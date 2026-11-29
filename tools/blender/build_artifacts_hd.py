# 高精度文物：车削体 + 柱面 UV + 程序化纹饰贴图 → public/models/artifacts-hd/<id>.glb
# 与 tools/blender/build_artifacts.py（lite 版，给小工具用）互不影响。
#
#   blender -b --factory-startup -P tools/blender/build_artifacts_hd.py
#
# 设计要点：
#  * 手写 lathe（顶点网格 96×N），不用 bmesh.ops.spin —— 这样每个剖面段都能指定材质
#    （外壁贴纹饰 / 内壁素釉），也能精确控制 UV 的接缝位置。
#  * 绕序：剖面在 (r,z) 平面上逆时针走（底→外壁→口沿→内壁→底心），四边形取
#    [i,j][i,j+1][i+1,j+1][i+1,j] 时法线朝外（已推导 + 导出前用有符号体积兜底校验）。
#  * u = atan2(y,x)/2π + 0.5 → 接缝落在 -X 侧；v = (z-z0)/(z1-z0)。
#    平器件（火照、贴花盘）用径向 v：柱面 v 在平面上退化成一圈，纹饰会看不见。
#  * 低频手作起伏用 mathutils.noise，幅度 ≤0.35% 尺寸；底面 z=0 不动（要坐得住）。

import bpy, bmesh, math, sys, os, json
from mathutils import Vector, noise

ROOT = r'D:/ECNU/BOKE/Porcelain_Workshop_Code'
TEX = ROOT + '/tools/artifacts/textures'
OUT = ROOT + '/public/models/artifacts-hd'
QA = ROOT + '/qa/artifacts-hd-sheet.png'
SEG = 96
TAU = math.pi * 2

# 单件体积预算（字节）+ 贴图编码质量兜底链。精细件放宽到 350 KB，其余维持 220 KB。
BUDGET = {
    'yingqing-bowl': (358400, (88, 82, 74, 66, 58, 50)),
    'linglong-bowl': (358400, (85, 78, 70, 62, 50)),
}
BUDGET_DEFAULT = (220000, (85, 74, 62, 50))


# ---------------------------------------------------------------- 剖面工具

def P(r, z, m):
    return (r, z, m)


def hole_rim(ci, verts, faces, fmat, sw=0.77, sh=0.88, depth=0.0007):
    """被删掉的那一整格，换成一圈斜口 + 斜口后面两片发光膜。
    孔口收成椭圆（米粒两头是圆的），四角仍留器壁；斜口往里收 0.7 mm，一侧受光一侧落影 ——
    「真开孔」和「贴纸」的分界就在这圈斜面上。发光膜按同一个双线性参数采样再径向内缩，
    所以它贴着器壁的曲率走，不会和壁面互穿（平圆片会扎穿斜壁，读成一圈黑边）。
    ci = 这一格四角的顶点索引（环序），新增顶点直接追加到 verts。"""
    c0, c1, c2, c3 = [verts[i].copy() for i in ci]

    def bl(s, t, inset=0.0):           # 双线性：格子内参数 → 世界坐标（可选径向内缩）
        p = (c0 * ((1 - s) * (1 - t)) + c1 * (s * (1 - t))
             + c2 * (s * t) + c3 * ((1 - s) * t))
        rr = math.hypot(p.x, p.y)
        if inset > 0.0 and rr > 1e-9:
            k2 = 1.0 - inset / rr
            p = Vector((p.x * k2, p.y * k2, p.z))
        return p

    pts = [(0.0, 0.0), (0.5, 0.0), (1.0, 0.0), (1.0, 0.5),
           (1.0, 1.0), (0.5, 1.0), (0.0, 1.0), (0.0, 0.5)]
    corner_at = {0: 0, 2: 1, 4: 2, 6: 3}
    outer, inner = [], []
    for k, (s, t) in enumerate(pts):
        if k in corner_at:             # 角沿用原来的环顶点，接缝不外露
            outer.append(ci[corner_at[k]])
        else:
            verts.append(bl(s, t))
            outer.append(len(verts) - 1)
    for (s, t) in pts:                 # 斜口内圈：椭圆，往里收 depth
        ds, dt = s - 0.5, t - 0.5
        L = math.hypot(ds, dt)
        cs, sn = (ds / L, dt / L) if L > 1e-9 else (1.0, 0.0)
        verts.append(bl(0.5 + sw * 0.5 * cs, 0.5 + sh * 0.5 * sn, depth))
        inner.append(len(verts) - 1)
    for k in range(8):
        n = (k + 1) % 8
        faces.append((outer[k], outer[n], inner[n], inner[k]))
        fmat.append(0)

    # 发光膜：(椭圆缩放, 内缩, 材质)。核心贴着斜口底、盖满孔口；光晕更大更深，只给斜角看。
    for (k, inset, mat) in ((0.98, 0.00050, 2), (1.40, 0.00190, 3)):
        base = len(verts)
        for (s, t) in pts:
            ds, dt = s - 0.5, t - 0.5
            L = math.hypot(ds, dt)
            cs, sn = (ds / L, dt / L) if L > 1e-9 else (1.0, 0.0)
            verts.append(bl(0.5 + sw * 0.5 * k * cs, 0.5 + sh * 0.5 * k * sn, inset))
        for m in range(1, 7):
            faces.append((base, base + m, base + m + 1))
            fmat.append(mat)


def build(profile, z0, z1, mode='z', r0=0.0, r1=1.0, wobble_amp=0.0, seed=0.0, extra=None,
          skip=None, seg=None, pierce=None):
    """profile: 闭合剖面 [(r,z,mat)]，最后一点到第一点也是一段（轴心两点段自动跳过）。
    skip(i, j)：第 i 段第 j 列的面不生成 —— 玲珑眼就是靠它真开孔。
    seg：圆周分段（默认 SEG）。玲珑碗用 192 —— 96 段时一个格子 4.4 mm 宽，
    米粒孔会变成方窗；192 段下一格 2.2 mm，2.2×5.0 才是米粒的长宽比。"""
    seg = seg or SEG
    verts, faces, fmat = [], [], []

    def ring(r, z):
        if r < 1e-7:
            verts.append(Vector((0.0, 0.0, z)))
            return [len(verts) - 1]
        idx = []
        for j in range(seg):
            a = TAU * j / seg
            idx.append(len(verts))
            verts.append(Vector((r * math.cos(a), r * math.sin(a), z)))
        return idx

    rings = [ring(r, z) for (r, z, _) in profile]
    n = len(profile)
    for i in range(n):
        j2 = (i + 1) % n
        A, B = rings[i], rings[j2]
        mat = profile[i][2]
        if len(A) == 1 and len(B) == 1:
            continue  # 轴心两点之间没有面积
        if len(A) == 1:
            for j in range(seg):
                faces.append((A[0], B[(j + 1) % seg], B[j]))
                fmat.append(mat)
        elif len(B) == 1:
            for j in range(seg):
                faces.append((A[j], A[(j + 1) % seg], B[0]))
                fmat.append(mat)
        else:
            for j in range(seg):
                if skip and skip(i, j):
                    if pierce:
                        pierce((A[j], A[(j + 1) % seg], B[(j + 1) % seg], B[j]),
                               verts, faces, fmat)
                    continue
                faces.append((A[j], A[(j + 1) % seg], B[(j + 1) % seg], B[j]))
                fmat.append(mat)

    # 手作起伏：只做低频、径向为主，别把器形搞歪
    if wobble_amp > 0:
        for v in verts:
            rr = math.hypot(v.x, v.y)
            if rr < 1e-6:
                continue
            nv = noise.noise_vector(Vector((v.x * 6 + seed, v.y * 6 + seed, v.z * 6)))
            dr = wobble_amp * (nv.x * 0.6 + nv.y * 0.6)
            v.x += v.x / rr * dr
            v.y += v.y / rr * dr
            if v.z > 2e-3:
                v.z += wobble_amp * 0.35 * nv.z

    if extra:
        for (ev, ef, em) in extra:
            base = len(verts)
            verts.extend([Vector(e) for e in ev])
            for f in ef:
                faces.append(tuple(base + k for k in f))
                fmat.append(em)
    return verts, faces, fmat


def tube(path, radii, seg=14, mat=0):
    """沿折线扫圆：口流、把手用。两端封口。"""
    verts, faces = [], []
    path = [Vector(p) for p in path]
    rings = []
    up = Vector((0, 0, 1))
    for i, p in enumerate(path):
        t = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)])
        if t.length < 1e-9:
            t = Vector((0, 0, 1))
        t.normalize()
        a = t.cross(up)
        if a.length < 1e-6:
            a = t.cross(Vector((1, 0, 0)))
        a.normalize()
        b = t.cross(a).normalized()
        idx = []
        for j in range(seg):
            ang = TAU * j / seg
            idx.append(len(verts))
            verts.append(p + (a * math.cos(ang) + b * math.sin(ang)) * radii[i])
        rings.append(idx)
    for i in range(len(rings) - 1):
        for j in range(seg):
            faces.append((rings[i][j], rings[i][(j + 1) % seg],
                          rings[i + 1][(j + 1) % seg], rings[i + 1][j]))
    c0 = len(verts); verts.append(path[0])
    for j in range(seg):
        faces.append((c0, rings[0][(j + 1) % seg], rings[0][j]))
    c1 = len(verts); verts.append(path[-1])
    for j in range(seg):
        faces.append((c1, rings[-1][j], rings[-1][(j + 1) % seg]))
    return verts, faces, mat


# ---------------------------------------------------------------- 剖面定义

def spec_yingqing_bowl():
    p = [P(0.0000, 0.0000, 0), P(0.0300, 0.0000, 0), P(0.0340, 0.0020, 0),
         P(0.0345, 0.0060, 0), P(0.0325, 0.0075, 0), P(0.0335, 0.0110, 0),
         P(0.0400, 0.0170, 0), P(0.0500, 0.0270, 0), P(0.0620, 0.0420, 0),
         P(0.0730, 0.0570, 0), P(0.0810, 0.0700, 0), P(0.0855, 0.0800, 0),
         P(0.0855, 0.0845, 0), P(0.0845, 0.0850, 0), P(0.0825, 0.0850, 0),
         P(0.0815, 0.0843, 1), P(0.0800, 0.0838, 1), P(0.0785, 0.0830, 1),
         P(0.0775, 0.0770, 1), P(0.0700, 0.0630, 1), P(0.0580, 0.0470, 1),
         P(0.0460, 0.0340, 1), P(0.0360, 0.0250, 1), P(0.0280, 0.0195, 1),
         P(0.0260, 0.0180, 1), P(0.0000, 0.0180, 1)]
    # inner = 内壁那圈刻花的独立贴图所覆盖的 z 段（v 从底到口，与 tools/artifacts/paint_textures.mjs 一致）
    return dict(id='yingqing-bowl', profile=p, z1=0.085, rough=0.10, base='#e9f1ec',
                inner=(0.0180, 0.0843))


def spec_yuan_meiping():
    p = [P(0.0000, 0.0000, 0), P(0.0300, 0.0000, 0), P(0.0340, 0.0025, 0),
         P(0.0345, 0.0060, 0), P(0.0330, 0.0080, 0), P(0.0340, 0.0110, 0),
         P(0.0420, 0.0200, 0), P(0.0560, 0.0400, 0), P(0.0700, 0.0700, 0),
         P(0.0790, 0.1100, 0), P(0.0845, 0.1600, 0), P(0.0855, 0.2050, 0),
         P(0.0800, 0.2350, 0), P(0.0700, 0.2560, 0), P(0.0550, 0.2740, 0),
         P(0.0400, 0.2870, 0), P(0.0290, 0.2955, 0), P(0.0220, 0.3020, 0),
         P(0.0185, 0.3055, 0), P(0.0170, 0.3060, 0), P(0.0150, 0.3055, 1),
         P(0.0145, 0.3045, 1), P(0.0145, 0.2990, 1), P(0.0165, 0.2920, 1),
         P(0.0210, 0.2840, 1), P(0.0330, 0.2760, 1), P(0.0500, 0.2680, 1),
         P(0.0680, 0.2560, 1), P(0.0730, 0.2100, 1), P(0.0690, 0.1650, 1),
         P(0.0560, 0.1120, 1), P(0.0430, 0.0700, 1), P(0.0320, 0.0380, 1),
         P(0.0240, 0.0225, 1), P(0.0000, 0.0225, 1)]
    return dict(id='yuan-meiping', profile=p, z1=0.306, rough=0.14, base='#f3eee3')


def spec_huozhao():
    p = [P(0.0130, 0.0100, 0), P(0.0180, 0.0104, 0), P(0.0230, 0.0107, 0),
         P(0.0280, 0.0110, 0), P(0.0330, 0.0112, 0), P(0.0380, 0.0113, 0),
         P(0.0430, 0.0113, 0), P(0.0480, 0.0112, 0), P(0.0530, 0.0109, 0),
         P(0.0580, 0.0104, 0), P(0.0620, 0.0100, 0), P(0.0625, 0.0095, 1),
         P(0.0625, 0.0030, 1), P(0.0570, 0.0022, 1), P(0.0500, 0.0018, 1),
         P(0.0420, 0.0016, 1), P(0.0340, 0.0016, 1), P(0.0260, 0.0018, 1),
         P(0.0190, 0.0022, 1), P(0.0135, 0.0028, 1), P(0.0130, 0.0060, 1)]
    return dict(id='huozhao-shard', profile=p, z1=0.012, mode='r', r0=0.013, r1=0.062,
                rough=0.35, base='#e2d0ae')


def spec_yuan_jar_figures():
    p = [P(0.0000, 0.0000, 0), P(0.0400, 0.0000, 0), P(0.0450, 0.0030, 0),
         P(0.0455, 0.0070, 0), P(0.0430, 0.0090, 0), P(0.0440, 0.0130, 0),
         P(0.0560, 0.0230, 0), P(0.0720, 0.0420, 0), P(0.0880, 0.0700, 0),
         P(0.0990, 0.1050, 0), P(0.1050, 0.1400, 0), P(0.1040, 0.1700, 0),
         P(0.0960, 0.1950, 0), P(0.0850, 0.2120, 0), P(0.0740, 0.2240, 0),
         P(0.0650, 0.2320, 0), P(0.0600, 0.2370, 0), P(0.0570, 0.2400, 0),
         P(0.0555, 0.2400, 1), P(0.0540, 0.2392, 1), P(0.0540, 0.2310, 1),
         P(0.0570, 0.2230, 1), P(0.0650, 0.2130, 1), P(0.0780, 0.2000, 1),
         P(0.0890, 0.1780, 1), P(0.0930, 0.1500, 1), P(0.0900, 0.1150, 1),
         P(0.0800, 0.0800, 1), P(0.0640, 0.0450, 1), P(0.0440, 0.0230, 1),
         P(0.0330, 0.0170, 1), P(0.0000, 0.0170, 1)]
    return dict(id='yuan-jar-figures', profile=p, z1=0.240, rough=0.14, base='#f3eee3')


def spec_linglong_bowl():
    # 米粒高度处插 4 个环（半径都落在原来的弦上 → 器形一点没变），得到两排 5 mm 高的「玲珑眼」格子；
    # 导出时把这两段的 16 列面整块删掉 = 真开孔（192 段下每格 2.2 mm 宽，2.2×5.0 才是米粒），
    # 孔里再塞发光米粒（见 grain_plugs）。
    p = [P(0.0000, 0.0000, 0), P(0.0280, 0.0000, 0), P(0.0320, 0.0025, 0),
         P(0.0325, 0.0062, 0), P(0.0308, 0.0078, 0), P(0.0318, 0.0112, 0),
         P(0.0380, 0.0165, 0), P(0.0480, 0.0240, 0), P(0.0580, 0.0340, 0),
         P(0.0660, 0.0450, 0), P(0.06641, 0.0460, 0), P(0.06845, 0.0510, 0),
         P(0.0705, 0.0560, 0), P(0.07067, 0.0570, 0), P(0.07150, 0.0620, 0),
         P(0.0725, 0.0680, 0), P(0.0730, 0.0755, 0), P(0.0730, 0.0795, 0),
         P(0.0720, 0.0800, 0), P(0.0700, 0.0800, 0), P(0.0690, 0.0793, 1),
         P(0.0675, 0.0788, 1), P(0.0660, 0.0780, 1), P(0.0650, 0.0720, 1),
         P(0.0580, 0.0580, 1), P(0.0480, 0.0430, 1), P(0.0390, 0.0320, 1),
         P(0.0300, 0.0240, 1), P(0.0230, 0.0185, 1), P(0.0215, 0.0170, 1),
         P(0.0000, 0.0170, 1)]
    za = next(i for i in range(len(p) - 1) if p[i][1] == 0.0460)   # 上排玲珑眼所在段
    zb = next(i for i in range(len(p) - 1) if p[i][1] == 0.0570)   # 下排
    return dict(id='linglong-bowl', profile=p, z1=0.080, rough=0.13, base='#f8f8ef',
                holes=[za, zb], hole_step=12, seg=192, grain=True)


def spec_yuhuchun():
    p = [P(0.0000, 0.0000, 0), P(0.0360, 0.0000, 0), P(0.0400, 0.0028, 0),
         P(0.0405, 0.0065, 0), P(0.0388, 0.0082, 0), P(0.0398, 0.0115, 0),
         P(0.0450, 0.0180, 0), P(0.0520, 0.0300, 0), P(0.0600, 0.0460, 0),
         P(0.0655, 0.0620, 0), P(0.0690, 0.0800, 0), P(0.0700, 0.0980, 0),
         P(0.0690, 0.1180, 0), P(0.0650, 0.1420, 0), P(0.0570, 0.1650, 0),
         P(0.0470, 0.1850, 0), P(0.0360, 0.2020, 0), P(0.0270, 0.2170, 0),
         P(0.0210, 0.2330, 0), P(0.0192, 0.2500, 0), P(0.0205, 0.2650, 0),
         P(0.0255, 0.2770, 0), P(0.0335, 0.2860, 0), P(0.0400, 0.2910, 0),
         P(0.0435, 0.2920, 0), P(0.0425, 0.2920, 1), P(0.0408, 0.2913, 1),
         P(0.0403, 0.2903, 1), P(0.0330, 0.2760, 1), P(0.0230, 0.2400, 1),
         P(0.0350, 0.2050, 1), P(0.0560, 0.1680, 1), P(0.0560, 0.1200, 1),
         P(0.0400, 0.0600, 1), P(0.0250, 0.0250, 1), P(0.0000, 0.0190, 1)]
    return dict(id='yuhuchun', profile=p, z1=0.292, rough=0.14, base='#f4efe4')


def spec_official_bowl():
    p = [P(0.0000, 0.0000, 0), P(0.0320, 0.0000, 0), P(0.0355, 0.0025, 0),
         P(0.0360, 0.0062, 0), P(0.0343, 0.0078, 0), P(0.0353, 0.0112, 0),
         P(0.0410, 0.0160, 0), P(0.0500, 0.0230, 0), P(0.0600, 0.0320, 0),
         P(0.0690, 0.0420, 0), P(0.0755, 0.0530, 0), P(0.0780, 0.0620, 0),
         P(0.0785, 0.0655, 0), P(0.0785, 0.0658, 0), P(0.0772, 0.0662, 0),
         P(0.0752, 0.0662, 0), P(0.0742, 0.0655, 1), P(0.0728, 0.0650, 1),
         P(0.0712, 0.0642, 1), P(0.0702, 0.0585, 1), P(0.0620, 0.0460, 1),
         P(0.0520, 0.0345, 1), P(0.0420, 0.0260, 1), P(0.0330, 0.0205, 1),
         P(0.0255, 0.0170, 1), P(0.0240, 0.0160, 1), P(0.0000, 0.0160, 1)]
    return dict(id='official-bowl', profile=p, z1=0.066, rough=0.12, base='#f7f3e8')


def spec_monk_cap():
    p = [P(0.0000, 0.0000, 0), P(0.0400, 0.0000, 0), P(0.0440, 0.0030, 0),
         P(0.0445, 0.0070, 0), P(0.0428, 0.0088, 0), P(0.0438, 0.0125, 0),
         P(0.0520, 0.0200, 0), P(0.0650, 0.0330, 0), P(0.0780, 0.0500, 0),
         P(0.0880, 0.0700, 0), P(0.0950, 0.0950, 0), P(0.0980, 0.1200, 0),
         P(0.0960, 0.1450, 0), P(0.0890, 0.1680, 0), P(0.0790, 0.1820, 0),
         P(0.0700, 0.1880, 0), P(0.0645, 0.1910, 0),
         # 僧帽盖：三级台阶收上去
         P(0.0670, 0.1928, 0), P(0.0672, 0.1962, 0), P(0.0640, 0.1980, 0),
         P(0.0560, 0.2000, 0), P(0.0540, 0.2038, 0), P(0.0545, 0.2070, 0),
         P(0.0470, 0.2088, 0), P(0.0400, 0.2115, 0), P(0.0395, 0.2162, 0),
         P(0.0400, 0.2192, 0), P(0.0300, 0.2212, 0), P(0.0205, 0.2262, 0),
         P(0.0175, 0.2312, 0), P(0.0135, 0.2342, 0), P(0.0000, 0.2350, 0)]
    sp = tube([(0.052, 0, 0.112), (0.082, 0, 0.130), (0.114, 0, 0.150), (0.140, 0, 0.170)],
              [0.020, 0.017, 0.013, 0.010], seg=14, mat=0)
    hd = tube([(-0.062, 0, 0.148), (-0.104, 0, 0.160), (-0.122, 0, 0.186),
               (-0.100, 0, 0.206), (-0.066, 0, 0.196)],
              [0.0085, 0.0085, 0.0085, 0.0085, 0.0085], seg=12, mat=0)
    return dict(id='monk-cap-ewer', profile=p, z1=0.235, rough=0.08, base='#6b1414',
                extra=[sp, hd])


def spec_ming_vat():
    p = [P(0.0000, 0.0000, 0), P(0.0550, 0.0000, 0), P(0.0600, 0.0035, 0),
         P(0.0605, 0.0080, 0), P(0.0585, 0.0100, 0), P(0.0595, 0.0140, 0),
         P(0.0730, 0.0240, 0), P(0.0900, 0.0400, 0), P(0.1060, 0.0600, 0),
         P(0.1190, 0.0850, 0), P(0.1280, 0.1150, 0), P(0.1330, 0.1450, 0),
         P(0.1340, 0.1750, 0), P(0.1310, 0.1980, 0), P(0.1250, 0.2120, 0),
         P(0.1190, 0.2220, 0), P(0.1150, 0.2280, 0), P(0.1120, 0.2300, 0),
         P(0.1108, 0.2300, 1), P(0.1090, 0.2295, 1), P(0.1085, 0.2285, 1),
         P(0.1085, 0.2200, 1), P(0.1130, 0.2100, 1), P(0.1200, 0.1950, 1),
         P(0.1250, 0.1700, 1), P(0.1240, 0.1400, 1), P(0.1150, 0.1050, 1),
         P(0.1000, 0.0700, 1), P(0.0800, 0.0400, 1), P(0.0600, 0.0240, 1),
         P(0.0450, 0.0180, 1), P(0.0000, 0.0180, 1)]
    return dict(id='ming-vat', profile=p, z1=0.230, rough=0.35, base='#f2ecdf')


def spec_decal_plate():
    p = [P(0.0000, 0.0135, 0), P(0.0200, 0.0135, 0), P(0.0400, 0.0136, 0),
         P(0.0520, 0.0142, 0), P(0.0620, 0.0160, 0), P(0.0740, 0.0195, 0),
         P(0.0860, 0.0235, 0), P(0.0980, 0.0272, 0), P(0.1080, 0.0295, 0),
         P(0.1150, 0.0300, 0), P(0.1180, 0.0298, 0), P(0.1180, 0.0290, 1),
         P(0.1120, 0.0255, 1), P(0.1000, 0.0215, 1), P(0.0860, 0.0175, 1),
         P(0.0720, 0.0140, 1), P(0.0620, 0.0118, 1), P(0.0570, 0.0110, 1),
         P(0.0565, 0.0030, 1), P(0.0545, 0.0000, 1), P(0.0430, 0.0000, 1),
         P(0.0420, 0.0030, 1), P(0.0420, 0.0095, 1), P(0.0380, 0.0110, 1),
         P(0.0300, 0.0125, 1), P(0.0200, 0.0133, 1), P(0.0100, 0.0135, 1)]
    return dict(id='decal-plate', profile=p, z1=0.030, mode='r', r0=0.0, r1=0.118,
                rough=0.16, base='#f8f5eb')


def spec_famille_vase():
    p = [P(0.0000, 0.0000, 0), P(0.0340, 0.0000, 0), P(0.0380, 0.0028, 0),
         P(0.0385, 0.0065, 0), P(0.0368, 0.0082, 0), P(0.0378, 0.0115, 0),
         P(0.0430, 0.0180, 0), P(0.0500, 0.0280, 0), P(0.0580, 0.0420, 0),
         P(0.0660, 0.0600, 0), P(0.0720, 0.0800, 0), P(0.0750, 0.1020, 0),
         P(0.0755, 0.1250, 0), P(0.0720, 0.1500, 0), P(0.0650, 0.1750, 0),
         P(0.0560, 0.1960, 0), P(0.0450, 0.2130, 0), P(0.0330, 0.2270, 0),
         P(0.0240, 0.2380, 0), P(0.0205, 0.2500, 0), P(0.0225, 0.2600, 0),
         P(0.0290, 0.2670, 0), P(0.0360, 0.2710, 0), P(0.0400, 0.2720, 0),
         P(0.0392, 0.2720, 1), P(0.0375, 0.2714, 1), P(0.0370, 0.2706, 1),
         P(0.0370, 0.2650, 1), P(0.0300, 0.2550, 1), P(0.0250, 0.2400, 1),
         P(0.0260, 0.2200, 1), P(0.0360, 0.2050, 1), P(0.0500, 0.1880, 1),
         P(0.0580, 0.1650, 1), P(0.0630, 0.1400, 1), P(0.0620, 0.1100, 1),
         P(0.0550, 0.0800, 1), P(0.0450, 0.0500, 1), P(0.0330, 0.0250, 1),
         P(0.0260, 0.0180, 1), P(0.0000, 0.0180, 1)]
    return dict(id='famille-vase', profile=p, z1=0.272, rough=0.16, base='#faf5e7')


def spec_lidded_jar():
    p = [P(0.0000, 0.0000, 0), P(0.0420, 0.0000, 0), P(0.0460, 0.0030, 0),
         P(0.0465, 0.0068, 0), P(0.0448, 0.0086, 0), P(0.0458, 0.0120, 0),
         P(0.0560, 0.0210, 0), P(0.0700, 0.0360, 0), P(0.0830, 0.0560, 0),
         P(0.0920, 0.0800, 0), P(0.0970, 0.1080, 0), P(0.0980, 0.1350, 0),
         P(0.0950, 0.1620, 0), P(0.0890, 0.1800, 0), P(0.0850, 0.1880, 0),
         P(0.0855, 0.1898, 0),
         P(0.0920, 0.1900, 0), P(0.0955, 0.1912, 0), P(0.0950, 0.1970, 0),
         P(0.0880, 0.1990, 0), P(0.0760, 0.2030, 0), P(0.0640, 0.2090, 0),
         P(0.0520, 0.2160, 0), P(0.0420, 0.2230, 0), P(0.0340, 0.2290, 0),
         P(0.0300, 0.2330, 0), P(0.0280, 0.2350, 0), P(0.0000, 0.2350, 0)]
    return dict(id='lidded-jar', profile=p, z1=0.235, rough=0.14, base='#f3eee2')


SPECS = [spec_yingqing_bowl, spec_yuan_meiping, spec_huozhao, spec_yuan_jar_figures,
         spec_linglong_bowl, spec_yuhuchun, spec_official_bowl, spec_monk_cap,
         spec_ming_vat, spec_decal_plate, spec_famille_vase, spec_lidded_jar]


# ---------------------------------------------------------------- 场景

def clear_scene():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for blk in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.lights,
                bpy.data.cameras):
        for it in list(blk):
            if it.users == 0:
                blk.remove(it)


def hex2rgb(h):
    h = h.lstrip('#')
    v = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4) for c in v)


def make_materials(spec):
    def bsdf(m):
        m.use_nodes = True
        return next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')

    def glaze(name, img_path, rough, base_color=None):
        m = bpy.data.materials.new(name)
        b = bsdf(m)
        if img_path:
            img = bpy.data.images.load(img_path, check_existing=True)
            img.colorspace_settings.name = 'sRGB'
            tex = m.node_tree.nodes.new('ShaderNodeTexImage')
            tex.image = img
            tex.interpolation = 'Linear'
            tex.location = (-400, 200)
            m.node_tree.links.new(tex.outputs['Color'], b.inputs['Base Color'])
        else:
            b.inputs['Base Color'].default_value = (*hex2rgb(base_color), 1.0)
        b.inputs['Roughness'].default_value = rough
        b.inputs['Metallic'].default_value = 0.0
        if 'IOR' in b.inputs:
            b.inputs['IOR'].default_value = 1.52
        return m

    def glow(name, color, strength):
        """玲珑米粒：glTF 里落地成 emissiveFactor + KHR_materials_emissive_strength。
        Base Color 压暗，免得被灯光洗成一张白纸 —— 亮点该由自发光给，不该由漫反射给。"""
        m = bpy.data.materials.new(name)
        b = bsdf(m)
        b.inputs['Base Color'].default_value = (0.14, 0.12, 0.10, 1.0)
        b.inputs['Roughness'].default_value = 0.4
        b.inputs['Metallic'].default_value = 0.0
        key = 'Emission Color' if 'Emission Color' in b.inputs else 'Emission'
        b.inputs[key].default_value = (*color, 1.0)
        if 'Emission Strength' in b.inputs:
            b.inputs['Emission Strength'].default_value = strength
        m.use_backface_culling = False          # 从碗内看也要亮
        return m

    mats = [glaze('Glaze_' + spec['id'], '%s/%s.png' % (TEX, spec['id']), spec['rough'])]
    inner_img = ('%s/%s-inner.png' % (TEX, spec['id'])) if spec.get('inner') else None
    mats.append(glaze('GlazeInner_' + spec['id'], inner_img,
                      min(0.5, spec['rough'] + 0.04), spec['base']))
    if spec.get('grain'):
        # 暖白偏琥珀，别用纯白：釉身本身在灯下已经接近白，纯白自发光等于没有对比，
        # 只会读成「贴了一张白纸」。暖色 vs 冷白釉，才是「里头透出光」的那个差。
        # 强度压到 1.25 —— 再高三通道全裁到 1.0，暖色就退化成纯白（Standard 只做 clip）。
        mats.append(glow('GrainCore_' + spec['id'], (1.00, 0.82, 0.58), 1.25))
        mats.append(glow('GrainHalo_' + spec['id'], (1.00, 0.58, 0.28), 1.0))
    return mats


def uv_of(co, spec, mat=0):
    u = (math.atan2(co.y, co.x) / TAU + 0.5) % 1.0
    if spec.get('mode') == 'r':
        v = (math.hypot(co.x, co.y) - spec['r0']) / (spec['r1'] - spec['r0'])
    elif mat == 1 and spec.get('inner'):
        z0, z1 = spec['inner']          # 内壁用独立小贴图：自己的 v 段，不跟外壁抢
        v = (co.z - z0) / (z1 - z0)
    else:
        v = co.z / spec['z1']
    return u, min(1.0, max(0.0, v))


def make_object(spec):
    wob = 0.0030 * max(max(p[0] for p in spec['profile']), spec['z1'])
    segs = spec.get('holes')
    step = spec.get('hole_step', 6)
    seg = spec.get('seg') or SEG
    skip = (lambda i, j: i in segs and j % step == 0) if segs else None
    verts, faces, fmat = build(spec['profile'], 0.0, spec['z1'],
                               mode=spec.get('mode', 'z'),
                               r0=spec.get('r0', 0.0), r1=spec.get('r1', 1.0),
                               wobble_amp=wob, seed=abs(hash(spec['id'])) % 100 * 0.37,
                               extra=spec.get('extra'), skip=skip, seg=seg,
                               pierce=hole_rim if segs else None)
    me = bpy.data.meshes.new(spec['id'])
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.validate(verbose=False)
    mats = make_materials(spec)
    for m in mats:
        me.materials.append(m)
    if len(me.polygons) == len(faces):
        for i, poly in enumerate(me.polygons):
            poly.material_index = min(len(mats) - 1, max(0, fmat[i]))
    else:
        print('  ! polygon count changed:', spec['id'], len(me.polygons), len(faces))
    for poly in me.polygons:
        poly.use_smooth = True

    # 法线方向兜底：有符号体积为负说明整体翻面 → 全部翻转
    vol = 0.0
    for poly in me.polygons:
        vs = [me.vertices[k].co for k in poly.vertices]
        vol += vs[0].dot(vs[1].cross(vs[2])) / 6.0
    if vol < 0:
        me.flip_normals()
        print('  ! normal flipped for', spec['id'], 'vol=%.6f' % vol)

    uv = me.uv_layers.new(name='UVMap')
    for poly in me.polygons:
        uvs = [uv_of(me.vertices[k].co, spec, poly.material_index) for k in poly.vertices]
        us = [a[0] for a in uvs]
        if max(us) - min(us) > 0.5:
            uvs = [((u + 1.0) if u < 0.5 else u, v) for (u, v) in uvs]
        for k, li in enumerate(poly.loop_indices):
            uv.data[li].uv = uvs[k]

    ob = bpy.data.objects.new(spec['id'], me)
    bpy.context.collection.objects.link(ob)
    return ob


def export(objs):
    os.makedirs(OUT, exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    rep = []
    for ob in objs:
        for o in bpy.data.objects:
            o.select_set(False)
        ob.select_set(True)
        bpy.context.view_layer.objects.active = ob
        path = '%s/%s.glb' % (OUT, ob.name)
        # 单件预算：贴图 WEBP 质量先高，超了才逐档降（纹样密度不动，只降编码质量）
        lim, ladder = BUDGET.get(ob.name, BUDGET_DEFAULT)
        for q in ladder:
            bpy.ops.export_scene.gltf(
                filepath=path, export_format='GLB', use_selection=True,
                export_apply=True, export_animations=False, export_cameras=False,
                export_lights=False, export_texcoords=True, export_normals=True,
                export_materials='EXPORT', export_image_format='WEBP',
                export_image_quality=q, export_yup=True)
            if os.path.getsize(path) <= lim:
                break
        rep.append({'id': ob.name, 'bytes': os.path.getsize(path), 'q': q,
                    'tri': sum(len(p.vertices) - 2 for p in ob.data.polygons)})
    return rep


def render_env(res_x, res_y, ortho_scale, target, samples=24, indirect=True):
    """Cycles + Standard + 主光/补光 + 正交相机；contact / detail 两张图共用。"""
    # 每次重建灯与相机，否则第二张图会叠光（过曝）。
    for o in [o for o in bpy.context.scene.objects if o.type in ('LIGHT', 'CAMERA')]:
        bpy.data.objects.remove(o, do_unlink=True)

    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.view_settings.view_transform = 'Standard'
    scene.render.resolution_x, scene.render.resolution_y = res_x, res_y
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    if not indirect:
        # 关掉间接光：发光米粒不许靠 Cycles 的全局光照伪造出引擎里并不存在的「光晕」。
        # 单件验收图用这个模式，等于只承认「直接看到的那点亮」。
        scene.cycles.max_bounces = 1
        scene.cycles.diffuse_bounces = 0
        scene.cycles.glossy_bounces = 0
        scene.cycles.transmission_bounces = 0

    world = bpy.data.worlds.new('W') if not scene.world else scene.world
    scene.world = world
    world.use_nodes = True
    bg = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs['Color'].default_value = (0.92, 0.90, 0.86, 1)
    bg.inputs['Strength'].default_value = 0.26

    cam_data = bpy.data.cameras.new('Cam')
    cam_data.type = 'ORTHO'
    cam_data.ortho_scale = ortho_scale
    cam = bpy.data.objects.new('Cam', cam_data)
    bpy.context.collection.objects.link(cam)
    d = Vector((0.62, -0.78, 0.28)).normalized()
    cam.location = target + d * 3.0
    cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
    scene.camera = cam

    def area(name, loc, power, size, color=(1, 1, 1)):
        ld = bpy.data.lights.new(name, 'AREA')
        ld.energy = power
        ld.size = size
        ld.color = color
        o = bpy.data.objects.new(name, ld)
        o.location = loc
        bpy.context.collection.objects.link(o)
        o.rotation_euler = (Vector((0, 0, 0.10)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        return o

    area('Key', (-1.2, -2.0, 2.2), 40, 1.6, (1.0, 0.98, 0.95))
    area('Fill', (1.8, -1.6, 0.9), 13, 2.6, (0.92, 0.95, 1.0))
    return scene


def render_to(scene, path):
    # 先写临时文件再改名：直接覆盖 qa/ 下的成品偶发被索引器占用，渲染白跑一趟。
    tmp = path + '.tmp.png'
    scene.render.filepath = tmp
    bpy.ops.render.render(write_still=True)
    if os.path.exists(tmp):
        os.replace(tmp, path)
    print('SHEET', path, os.path.getsize(path) if os.path.exists(path) else -1)


def row_positions(objs, gap):
    """沿 X 一字排开。相机有俯角，横向位移会在屏幕上产生下沉 → 逐件补偿 z，才是真的「一字」。"""
    d = Vector((0.62, -0.78, 0.28)).normalized()
    horiz = math.hypot(d.x, d.y)
    kz = d.z / horiz * (d.x / horiz)          # tan(俯角) × u_x
    flat = ('huozhao-shard', 'decal-plate')   # 平件立起来，不然盘面/釉斑朝上看不见
    for i, ob in enumerate(objs):
        x = (i - (len(objs) - 1) / 2.0) * gap
        ob.location.x = x
        ob.location.z = kz * x
        if ob.name in flat:
            ob.rotation_euler = (math.radians(74), 0, 0)
            ob.location.z += 0.085


def contact_sheet(objs, path):
    for ob in objs:
        ob.hide_render = False
    row_positions(objs, 0.198)
    scene = render_env(1800, 520, 2.45, Vector((0, 0, 0.115)))
    render_to(scene, path)


def view_sheet(ob, path, views, ortho_scale=0.55, res=(1600, 720), gap=0.175,
               cz=0.042, samples=24):
    """单件多视图（正交）：views = [(yaw_deg, tilt_deg)]，clone 共用网格数据。
    正交相机不动，倾斜件自己居中 —— 每格都按包围盒摆正，才不会被裁掉。"""
    for o in bpy.data.objects:
        if o.type == 'MESH':
            o.hide_render = True
    clones = []
    for (yaw, tilt) in views:
        c = ob.copy()
        bpy.context.collection.objects.link(c)
        c.hide_render = False
        c.rotation_euler = (math.radians(tilt), 0, math.radians(yaw))
        clones.append(c)
    d = Vector((0.62, -0.78, 0.28)).normalized()
    horiz = math.hypot(d.x, d.y)
    kz = d.z / horiz * (d.x / horiz)
    for i, c in enumerate(clones):
        x = (i - (len(clones) - 1) / 2.0) * gap
        c.location = (x, 0.0, 0.0)           # 先清零：clone 会继承 row_positions 留下的 z
    bpy.context.view_layer.update()
    for i, c in enumerate(clones):
        x = (i - (len(clones) - 1) / 2.0) * gap
        mw = c.matrix_world
        zs = [(mw @ Vector(cn)).z for cn in c.bound_box]
        c.location.z = cz + kz * x - (min(zs) + max(zs)) * 0.5
    scene = render_env(res[0], res[1], ortho_scale, Vector((0, 0, cz)),
                       samples=samples, indirect=False)
    render_to(scene, path)


def detail_sheet(objs, path):
    """两件特写（yuan-meiping / famille-vase），每件正视 + 45°。
    正交投影下屏幕尺寸只由 ortho_scale 决定：1600×720、ortho 0.816 → 0.306 m 的梅瓶约 600 px 高。"""
    picks = [o for o in objs if o.name in ('yuan-meiping', 'famille-vase')]
    for ob in objs:
        ob.hide_render = True                 # 联图里的 12 件不参与这张
    clones = []
    for ob in picks:
        for ang in (0.0, 45.0):
            c = ob.copy()                     # 共用网格数据，只改位置与朝向
            bpy.context.collection.objects.link(c)
            c.hide_render = False
            c.rotation_euler = (0, 0, math.radians(ang))
            clones.append(c)
    row_positions(clones, 0.185)
    scene = render_env(1600, 720, 0.816, Vector((0, 0, 0.150)))
    render_to(scene, path)


def main():
    clear_scene()
    objs = []
    for fn in SPECS:
        spec = fn()
        ob = make_object(spec)
        objs.append(ob)
        tri = sum(len(p.vertices) - 2 for p in ob.data.polygons)
        print('OBJ %-18s tri=%-5d verts=%-5d' % (spec['id'], tri, len(ob.data.vertices)))
    rep = export(objs)
    print('GLB ' + json.dumps(rep))
    if '--no-sheet' not in sys.argv:
        byid = {o.name: o for o in objs}
        qadir = os.path.dirname(QA)
        contact_sheet(objs, QA)
        detail_sheet(objs, QA.replace('-sheet.png', '-detail.png'))
        # 影青：正视 / 45° / 俯视（俯视是为了看内壁那圈刻花）
        view_sheet(byid['yingqing-bowl'], '%s/yingqing-detail.png' % qadir,
                   [(0.0, 0.0), (45.0, 0.0), (0.0, 55.0)])
        # 玲珑：正视 / 45° / 侧后方 150°（侧后看米粒会不会掉成白贴纸）
        view_sheet(byid['linglong-bowl'], '%s/linglong-detail.png' % qadir,
                   [(0.0, 0.0), (45.0, 0.0), (150.0, 20.0)])
    print('TOTAL', sum(r['bytes'] for r in rep))
    sys.stdout.flush()


if __name__ == '__main__':
    main()
