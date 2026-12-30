"""Generate structured Phase 1 JSON data and derived runtime asset copies.

Reads the authoritative read-only files in assets/source/ without modifying them,
writes JSON files to src/data/, and copies runtime assets to public/.
"""

import json
import math
import os
import re
import shutil
import xml.etree.ElementTree as ET
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SVG_PATH = os.path.join(ROOT, 'assets', 'source', 'xian-metro-station-emblems.svg')
IMG_DIR = os.path.join(ROOT, 'assets', 'source', 'image')
DATA_DIR = os.path.join(ROOT, 'src', 'data')
PUBLIC_MAP_DIR = os.path.join(ROOT, 'public', 'map')
PUBLIC_EMBLEMS_DIR = os.path.join(ROOT, 'public', 'emblems')

# Deterministic, human-readable ASCII slugs for all 248 metro stations,
# 18 Line_YB stations, and 6 NOTE transport-hub icons.
# Prefixes: none for metro, 'yb-' for Line_YB, 'hub-' for NOTE hubs.
METRO_ID_MAP = {
    # Line_XH
    '户县': 'huxian',
    # Line_1
    '咸阳西站-2': 'xianyang-west',
    '宝泉路': 'baoquan-lu',
    '中华西路': 'zhonghua-west-lu',
    '安谷': 'angu',
    '陈杨寨': 'chenyangzhai',
    '白马河': 'baimahe',
    '陕西中医药大学': 'shaanxi-tcm-university',
    '沣河森林公园': 'fenghe-forest-park',
    '北槐': 'beihuai',
    '沣东自贸园': 'fengdong-ftz-park',
    '后卫寨': 'houweizhai',
    '三桥': 'sanqiao',
    '皂河': 'zaohe',
    '枣园': 'zaoyuan',
    '汉城路': 'hancheng-lu',
    '劳动路': 'laodong-lu',
    '玉祥门': 'yuxiangmen',
    '洒金桥': 'sajin-qiao',
    '朝阳门': 'chaoyangmen',
    '康复路': 'kangfu-lu',
    '长乐坡': 'changlepo',
    '浐河': 'chanhe',
    '半坡': 'banpo',
    # Line_2
    '草滩': 'caotan',
    '红会医院北区': 'honghui-hospital-north',
    '北苑': 'beiyuan',
    '凤城十路': 'fengcheng-10-lu',
    '市图书馆': 'city-library',
    '大明宫西': 'daminggong-west',
    '龙首原': 'longshouyuan',
    '安远门': 'anyuanmen',
    '永宁门': 'yongningmen',
    '体育场': 'tiyuchang',
    '纬一街': 'weiyi-jie',
    '三爻': 'sanyao',
    '凤栖原': 'fengqiyuan',
    '韦曲南': 'weiqu-south',
    '何家营': 'hejiaying',
    '常宁宫': 'changninggong',
    # Line_3
    '保税区': 'baoshuiqu',
    '新筑': 'xinzhu',
    '务庄': 'wuzhuang',
    '国际港务区': 'international-port-area',
    '香湖湾': 'xianghuwan',
    '浐灞中心': 'chanba-center',
    '桃花潭': 'taohuatan',
    '辛家庙': 'xinjiamiao',
    '石家街': 'shijiajie',
    '胡家庙': 'hujiamiao',
    '长乐公园': 'changle-park',
    '延兴门': 'yanxingmen',
    '北池头': 'beichitou',
    '吉祥村': 'jixiangcun',
    '太白南路': 'taibai-south-lu',
    '丈八北路': 'zhangba-north-lu',
    # Line_4
    '元朔路': 'yuanshuo-lu',
    '凤城十二路': 'fengcheng-12-lu',
    '凤城九路': 'fengcheng-9-lu',
    '文景路': 'wenjing-lu',
    '常青路': 'changqing-lu',
    '百花村': 'baihuacun',
    '大明宫北': 'daminggong-north',
    '大明宫': 'daminggong',
    '含元殿': 'hanyuan-hall',
    '西安站-2': 'xian-railway-station',
    '和平门': 'hepingmen',
    '大唐芙蓉园': 'tang-paradise',
    '金滹沱': 'jinhutuo',
    '航天大道': 'hangtian-avenue',
    '飞天路': 'feitian-lu',
    '神舟大道': 'shenzhou-avenue',
    '航天东路': 'hangtian-east-lu',
    '航天新城': 'hangtian-new-town',
    '元凤二路': 'yuanfeng-2-lu',
    '市中医医院': 'city-tcm-hospital',
    # Line_5
    '创新港': 'chuangxingang',
    '创新港东': 'chuangxingang-east',
    '翱翔小镇': 'aoxiang-town',
    '钓台': 'diaotai',
    '沣西文化公园': 'fengxi-cultural-park',
    '东马坊': 'dongmafang',
    '高桥': 'gaoqiao',
    '文教园': 'wenjiaoyuan',
    '镐京': 'haojing',
    '复兴大道南': 'fuxing-avenue-south',
    '斗门': 'doumen',
    '王寺': 'wangsi',
    '汉溪湖': 'hanxihu',
    '丰庆公园': 'fengqing-park',
    '边家村': 'bianjiacun',
    '省人民医院·黄雁村': 'provincial-hospital-huangyancun',
    '文艺路': 'wenyi-lu',
    '太乙路': 'taiyi-lu',
    '理工大曲江校区': 'xaut-qujiang-campus',
    '黄渠头': 'huangqutou',
    '月登阁': 'yuedengge',
    '雁鸣湖': 'yanminghu',
    '西安东站-2': 'xian-east',
    '西窑头': 'xiyaotou',
    '张家堡': 'zhangjiabao',
    '石桥立交': 'shiqiao-overpass',
    '凤城五路': 'fengcheng-5-lu',
    '八里村': 'balicun',
    '元鼎路': 'yuanding-lu',
    '西安科技大学': 'xust',
    '雁翔路北口': 'yanxiang-lu-north',
    # Line_6
    '西安南站': 'xian-south',
    '西电科大南校区·未来之瞳': 'xidian-south-future-eye',
    '西安国际医学中心': 'xian-intl-medical-center',
    '仁村': 'rencun',
    '西部大道_西太路口_': 'xibu-avenue-xitai-lu',
    '造字台': 'zaozitai',
    '丈八六路': 'zhangba-6-lu',
    '丈八一路': 'zhangba-1-lu',
    '木塔寺': 'mutasi',
    '甘家寨': 'ganjiiazhai',
    '科技二路': 'keji-2-lu',
    '科技六路': 'keji-6-lu',
    '安定门': 'andingmen',
    '桥梓口': 'qiaozikou',
    '广济街': 'guangji-jie',
    '长乐门': 'changlemen',
    '兴庆宫': 'xingqinggong',
    '交通大学·兴庆宫': 'xjtu-xingqinggong',
    '公园南路': 'gongyuan-south-lu',
    '卫星测控中心': 'satellite-control-center',
    '田家湾': 'tianjiawan',
    '穆将王': 'mujiangwang',
    '纺六路': 'fang-6-lu',
    '纺二路': 'fang-2-lu',
    # Line_8 (ring line)
    '大白杨': 'dabaiyang',
    '小白杨': 'xiaobaiyang',
    '丰禾路': 'fenghe-lu',
    '土门': 'tumen',
    '光化门': 'guanghuamen',
    '山门口': 'shanmenkou',
    '东仪路': 'dongyi-lu',
    '安化门': 'anhuamen',
    '寒窑': 'hanyao',
    '曲江池东': 'qujiangchi-east',
    '新开门': 'xinkaimen',
    '等驾坡': 'dengjiapo',
    '植物园': 'botanical-garden',
    '曲江大道': 'qujiang-avenue',
    '缪家寨': 'miaojiazhai',
    '幸福林带北': 'xingfu-belt-north',
    '米家崖': 'mijiaya',
    '广泰门北': 'guangtaimen-north',
    '北辰东路': 'beichen-east-lu',
    '红庙坡': 'hongmiaopo',
    '景曜门': 'jingyaomen',
    '光泰门': 'guangtaimen',
    '东等驾坡': 'east-dengjiapo',
    '西等驾坡': 'west-dengjiapo',
    '万寿南路东': 'wanshou-south-east',
    '韩森寨': 'hansenzhai',
    '东郊': 'dongjiao',
    '王家坟': 'wangjiafen',
    '苏王村': 'suwangcun',
    '杨家庄': 'yangjiazhuang',
    '余家寨东': 'yujiazhai-east',
    '市第三医院': 'third-hospital',
    '白家口': 'baijiakou',
    '新桃园': 'xintaoyuan',
    '延平门西': 'yanpingmen-west',
    '金业路': 'jinye-lu',
    '木塔寺西': 'mutasi-west',
    '电视塔东': 'tv-tower-east',
    '大唐不夜城': 'datang-everbright-city',
    '曲江池西东': 'qujiangchi-west-east',
    '堡子村': 'baozicun',
    '范家村': 'fanjiacun',
    '新风路': 'xinfeng-lu',
    '明光路': 'mingguang-lu',
    '玄武路': 'xuanwu-lu',
    '霸城门': 'bachengmen',
    '大风阁': 'dafengge',
    # Line_9
    '香王': 'xiangwang',
    '灞柳二路': 'baliu-2-lu',
    '田王': 'tianwang',
    '洪庆': 'hongqing',
    '紫霞三路': 'zixia-3-lu',
    '凤凰池': 'fenghuangchi',
    '鹦鹉寺公园': 'yingwusi-park',
    '芷阳广场': 'zhiyang-square',
    '西工程大·西科大_临潼校区_': 'xpu-xust-lintong',
    '西花园': 'xihuayuan',
    '华清池': 'huaqingchi',
    '东三岔': 'dongsancha',
    '银桥大道': 'yinqiao-avenue',
    '秦陵西': 'qinling-west',
    # Line_10
    '昭慧广场': 'zhaohui-square',
    '杏王': 'xingwang',
    '鹿苑大道': 'luyuan-avenue',
    '榆楚': 'yuchu',
    '崇皇': 'chonghuang',
    '军庄': 'junzhuang',
    '杨官寨': 'yangguanzhai',
    '泾渭半岛': 'jingwei-peninsula',
    '水流': 'shuiliu',
    '西堡': 'xibu',
    '未央湖': 'weiyanghu',
    '景家堡': 'jingjiabao',
    '红旗厂': 'hongqi-factory',
    '团结村': 'tuanjiecun',
    '帽珥冢': 'maoerzhong',
    # Line_14
    '机场西_T1_T2_T3_': 'airport-west-t1-t2-t3',
    '机场_T5_': 'airport-t5',
    '空港新城': 'konggang-new-city',
    '艺术中心': 'art-center',
    '摆旗寨': 'baiqizhai',
    '长陵': 'changling',
    '秦汉新城': 'qinhan-new-city',
    '秦宫': 'qingong',
    '渭河南': 'weihe-south',
    '文景山公园': 'wenjingshan-park',
    '北辰': 'beichen',
    '奥体中心': 'olympic-sports-center',
    '新寺': 'xinsi',
    '港务大道': 'gangwu-avenue',
    '贺韶': 'heshao',
    # Line_15
    '细柳': 'xiliu',
    '府君庙': 'fujunmiao',
    '祝村西': 'zhucun-west',
    '郭杜': 'guodu',
    '樱花广场': 'sakura-square',
    '邮电大学': 'xupt',
    '长安广场': 'changan-square',
    '皇子坡': 'huangzipo',
    '东兆余': 'dongzhaoyu',
    # Line_16
    '秦创原中心': 'qinchuangyuan-center',
    '西咸大厦': 'xixian-building',
    '复兴大道北': 'fuxing-avenue-north',
    '西安国际足球中心': 'xian-intl-football-center',
    '细柳营': 'xiliuying',
    '沣东城市广场': 'fengdong-city-square',
    '诗经里': 'shijingli',
    # Interchange (40)
    '西安北站-2': 'xian-north',
    '行政中心': 'xingzheng-center',
    '青少年中心': 'youth-center',
    '北大街': 'beidajie',
    '钟楼': 'zhonglou',
    '南稍门': 'nanshaomen',
    '小寨': 'xiaozhai',
    '电视塔': 'tv-tower',
    '航天城': 'hangtiancheng',
    '纺织城': 'fangzhicheng',
    '万寿路': 'wanshou-lu',
    '通化门': 'tonghuamen',
    '五路口': 'wulukou',
    '开远门': 'kaiyuanmen',
    '上林路': 'shanglin-lu',
    '双寨': 'shuangzhai',
    '广泰门': 'guangtaimen',
    '咸宁路': 'xianning-lu',
    '青龙寺': 'qinglongsi',
    '大雁塔': 'dayanta',
    '科技路': 'keji-lu',
    '延平门': 'yanpingmen',
    '鱼化寨-2': 'yuhuazhai',
    '余家寨': 'yujiazhai',
    '大差市': 'dachashi',
    '建筑科技大学·李家村': 'xauat-lijiacun',
    '曲江池西': 'qujiangchi-west',
    '东长安街': 'east-changan-jie',
    '欢乐谷': 'happy-valley',
    '阿房宫南': 'epanggong-south',
    '金光门': 'jinguangmen',
    '马腾空': 'matengkong',
    '郭杜西': 'guodu-west',
    '省体育馆': 'provincial-stadium',
    '万寿南路': 'wanshou-south-lu',
    '丈八四路-2': 'zhangba-4-lu',
    '西北工业大学_both_owned_by_5_6': 'nwpu',
    '井上村_First_belong_to_Line_10': 'jingshangcun',
    '西安工大·武德路_First_belong_to_Line_14': 'xatu-wude-lu',
    '祝村_First_belong_to_Line_15': 'zhucun',
    # Additional potential exact names from SVG (verified below)
    '西铁局': 'xitieju',
    '大明宫西': 'daminggong-west',
    '南门': 'nanmen',
    '西稍门': 'xishaomen',
    '大唐西市': 'datang-xishi',
    '汉城南路': 'hancheng-south-lu',
    '太白路': 'taibai-lu',
    '含光门': 'hanguangmen',
    '省政务大厅': 'provincial-gov-hall',
    '朱雀大街': 'zhuque-dajie',
    '雁塔西路': 'yanta-west-lu',
    '会展中心': 'exhibition-center',
    '国展中心': 'intl-exhibition-center',
    '东郊': 'dongjiao',
    '苏巷': 'suxiang',
    '长安通': 'changantong',
    '省图': 'provincial-library',
    '杜城': 'ducheng',
    '城南客运站': 'chengnan-bus-station',
    '东三爻': 'dong-sanyao',
    '韦曲北': 'weiqu-north',
    '航天中路': 'hangtian-middle-lu',
    '香积寺': 'xiangjisi',
    '太白南': 'taibai-south',
    '甘家寨': 'ganjiazhai',
    '郭杜东': 'guodu-east',
    '西太': 'xitai',
    '西安国际港': 'xian-intl-port',
    '北客站': 'north-railway-station',
    '北客站北广场': 'north-station-north-square',
}

YB_ID_MAP = {
    '恒业大道': 'yb-hengye-avenue',
    '祝村': 'yb-zhucun',
    '毕原二路': 'yb-biyuan-2-lu',
    '西太路': 'yb-xitai-lu',
    '发展大道': 'yb-fazhan-avenue',
    '时代广场': 'yb-times-square',
    '紫薇田园都市': 'yb-ziwei-garden-city',
    '付村': 'yb-fucun',
    '丈八四路': 'yb-zhangba-4-lu',
    '丈八五路': 'yb-zhangba-5-lu',
    '东滩': 'yb-dongtan',
    '丈八七路': 'yb-zhangba-7-lu',
    '锦业路西': 'yb-jinye-lu-west',
    '软件新城': 'yb-software-new-city',
    '省图高新馆': 'yb-provincial-library-hitech',
    '天谷四路': 'yb-tiangu-4-lu',
    '西晁': 'yb-xichao',
    '鱼化寨': 'yb-yuhuazhai',
}

HUB_ID_MAP = {
    '西安北站': ('hub-xian-north', '西安北站（铁路枢纽）', 'rail'),
    '咸阳西站': ('hub-xianyang-west', '咸阳西站（铁路枢纽）', 'rail'),
    '西安站': ('hub-xian-railway-station', '西安站（铁路枢纽）', 'rail'),
    '西安东站': ('hub-xian-east', '西安东站（铁路枢纽）', 'rail'),
    '西安咸阳机场': ('hub-airport-t1-t2-t3', '西安咸阳国际机场（T1、T2、T3）', 'airport'),
    '西安咸阳机场-2': ('hub-airport-t5', '西安咸阳国际机场（T5）', 'airport'),
}

LINE_META = [
    ('Line_1', 'line-1', '1号线', '1', 'metro'),
    ('Line_2', 'line-2', '2号线', '2', 'metro'),
    ('Line_3', 'line-3', '3号线', '3', 'metro'),
    ('Line_4', 'line-4', '4号线', '4', 'metro'),
    ('Line_5', 'line-5', '5号线', '5', 'metro'),
    ('Line_6', 'line-6', '6号线', '6', 'metro'),
    ('Line_8', 'line-8', '8号线（环线）', '8', 'metro'),
    ('Line_9', 'line-9', '9号线', '9', 'metro'),
    ('Line_10', 'line-10', '10号线', '10', 'metro'),
    ('Line_14', 'line-14', '14号线（机场线）', '14', 'metro'),
    ('Line_15', 'line-15', '15号线', '15', 'metro'),
    ('Line_16', 'line-16', '16号线', '16', 'metro'),
    ('Line_XH', 'line-xh', '西户线', '西户', 'metro'),
    ('Line_YB', 'line-yb', '高新云巴', '云巴', 'yunba'),
]

LAYER_TO_LINE_ID = {layer: lid for layer, lid, _, _, _ in LINE_META}
# Complete interchange line memberships confirmed by the project author (2026-12-25).
# Note: 鱼化寨 (Line 3), 丈八四路 (Line 6), 祝村 (Line 15) interchange with Line_YB via out-of-station transfer.
INTERCHANGE_LINES_BY_NAME = {
    '阿房宫南': ['line-5', 'line-xh'],
    '北大街': ['line-1', 'line-2'],
    '大差市': ['line-4', 'line-6'],
    '大雁塔': ['line-3', 'line-4'],
    '电视塔': ['line-2', 'line-8'],
    '东长安街': ['line-4', 'line-15'],
    '纺织城': ['line-1', 'line-6', 'line-9'],
    '广泰门': ['line-3', 'line-8'],
    '郭杜西': ['line-6', 'line-15'],
    '航天城': ['line-2', 'line-15'],
    '欢乐谷': ['line-5', 'line-16'],
    '建筑科技大学·李家村': ['line-4', 'line-5'],
    '金光门': ['line-5', 'line-8'],
    '井上村': ['line-8', 'line-10'],
    '开远门': ['line-1', 'line-8'],
    '科技路': ['line-3', 'line-6'],
    '马腾空': ['line-5', 'line-8'],
    '南稍门': ['line-2', 'line-5'],
    '青龙寺': ['line-3', 'line-5'],
    '青少年中心': ['line-2', 'line-8'],
    '曲江池西': ['line-4', 'line-8'],
    '上林路': ['line-1', 'line-16'],
    '省体育馆': ['line-6', 'line-8'],
    '双寨': ['line-3', 'line-14'],
    '通化门': ['line-1', 'line-3'],
    '万寿路': ['line-1', 'line-8'],
    '万寿南路': ['line-6', 'line-8'],
    '五路口': ['line-1', 'line-4'],
    '西安北站': ['line-2', 'line-4', 'line-14'],
    '西安工大·武德路': ['line-10', 'line-14'],
    '西北工业大学': ['line-5', 'line-6'],
    '咸宁路': ['line-3', 'line-6'],
    '小寨': ['line-2', 'line-3'],
    '行政中心': ['line-2', 'line-4'],
    '延平门': ['line-3', 'line-8'],
    '余家寨': ['line-4', 'line-8'],
    '钟楼': ['line-2', 'line-6'],
    '丈八四路': ['line-6'],
    '祝村': ['line-15'],
    '鱼化寨': ['line-3'],
}
INTERCHANGE_VERIFIED_DATE = '2026-12-25'
SVG_VERIFIED_DATE = '2026-12-23'

YB_TRANSFER_METRO_NAMES = {'祝村', '丈八四路', '鱼化寨'}

def lt(tag):
    return tag.split('}', 1)[1] if '}' in tag else tag

TOKEN_RE = re.compile(r'[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?')

def arc_points(x1, y1, rx, ry, phi_deg, fa, fs, x2, y2, steps=32):
    if x1 == x2 and y1 == y2:
        return [(x2, y2)]
    rx, ry = abs(rx), abs(ry)
    if rx == 0 or ry == 0:
        return [(x2, y2)]
    phi = math.radians(phi_deg % 360.0)
    cp, sp = math.cos(phi), math.sin(phi)
    dx2, dy2 = (x1 - x2) / 2.0, (y1 - y2) / 2.0
    x1p = cp * dx2 + sp * dy2
    y1p = -sp * dx2 + cp * dy2
    lam = (x1p ** 2) / (rx ** 2) + (y1p ** 2) / (ry ** 2)
    if lam > 1.0:
        s = math.sqrt(lam)
        rx *= s
        ry *= s
    num = max(0.0, rx ** 2 * ry ** 2 - rx ** 2 * y1p ** 2 - ry ** 2 * x1p ** 2)
    den = rx ** 2 * y1p ** 2 + ry ** 2 * x1p ** 2
    coef = math.sqrt(num / den) if den != 0 else 0.0
    if bool(fa) == bool(fs):
        coef = -coef
    cxp = coef * (rx * y1p / ry)
    cyp = coef * (-ry * x1p / rx)
    cx = cp * cxp - sp * cyp + (x1 + x2) / 2.0
    cy = sp * cxp + cp * cyp + (y1 + y2) / 2.0
    def va(ux, uy, vx, vy):
        return math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)
    t1 = va(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry)
    dt = va((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry)
    if not fs and dt > 0:
        dt -= 2 * math.pi
    elif fs and dt < 0:
        dt += 2 * math.pi
    return [
        (
            cx + rx * math.cos(t1 + dt * i / steps) * cp - ry * math.sin(t1 + dt * i / steps) * sp,
            cy + rx * math.cos(t1 + dt * i / steps) * sp + ry * math.sin(t1 + dt * i / steps) * cp,
        )
        for i in range(1, steps + 1)
    ]

def path_bbox(d):
    tokens = TOKEN_RE.findall(d)
    i = 0
    cmd = None
    cx = cy = sx = sy = 0.0
    last_cp = None
    last_cmd = None
    pts = []
    def cubic(p0, p1, p2, p3, n=12):
        out = []
        for k in range(1, n + 1):
            t = k / n
            mt = 1 - t
            out.append((
                mt**3*p0[0] + 3*mt**2*t*p1[0] + 3*mt*t**2*p2[0] + t**3*p3[0],
                mt**3*p0[1] + 3*mt**2*t*p1[1] + 3*mt*t**2*p2[1] + t**3*p3[1],
            ))
        return out
    def quad(p0, p1, p2, n=10):
        out = []
        for k in range(1, n + 1):
            t = k / n
            mt = 1 - t
            out.append((
                mt**2*p0[0] + 2*mt*t*p1[0] + t**2*p2[0],
                mt**2*p0[1] + 2*mt*t*p1[1] + t**2*p2[1],
            ))
        return out
    while i < len(tokens):
        t = tokens[i]
        if t.isalpha():
            cmd = t
            i += 1
            if cmd in ('Z', 'z'):
                cx, cy = sx, sy
                last_cmd = cmd
                last_cp = None
                continue
        if cmd == 'M':
            cx, cy = float(tokens[i]), float(tokens[i+1]); i += 2
            sx, sy = cx, cy; pts.append((cx, cy)); last_cmd = cmd; last_cp = None; cmd = 'L'
        elif cmd == 'm':
            cx += float(tokens[i]); cy += float(tokens[i+1]); i += 2
            sx, sy = cx, cy; pts.append((cx, cy)); last_cmd = cmd; last_cp = None; cmd = 'l'
        elif cmd == 'L':
            cx, cy = float(tokens[i]), float(tokens[i+1]); i += 2
            pts.append((cx, cy)); last_cmd = cmd; last_cp = None
        elif cmd == 'l':
            cx += float(tokens[i]); cy += float(tokens[i+1]); i += 2
            pts.append((cx, cy)); last_cmd = cmd; last_cp = None
        elif cmd == 'H':
            cx = float(tokens[i]); i += 1
            pts.append((cx, cy)); last_cmd = cmd; last_cp = None
        elif cmd == 'h':
            cx += float(tokens[i]); i += 1
            pts.append((cx, cy)); last_cmd = cmd; last_cp = None
        elif cmd == 'V':
            cy = float(tokens[i]); i += 1
            pts.append((cx, cy)); last_cmd = cmd; last_cp = None
        elif cmd == 'v':
            cy += float(tokens[i]); i += 1
            pts.append((cx, cy)); last_cmd = cmd; last_cp = None
        elif cmd in ('C', 'c'):
            x1, y1, x2, y2, x, y = [float(tokens[i+k]) for k in range(6)]; i += 6
            if cmd == 'c':
                x1 += cx; y1 += cy; x2 += cx; y2 += cy; x += cx; y += cy
            pts.extend(cubic((cx, cy), (x1, y1), (x2, y2), (x, y)))
            last_cp = (x2, y2); cx, cy = x, y; last_cmd = cmd
        elif cmd in ('S', 's'):
            x2, y2, x, y = [float(tokens[i+k]) for k in range(4)]; i += 4
            if cmd == 's':
                x2 += cx; y2 += cy; x += cx; y += cy
            if last_cmd in ('C', 'c', 'S', 's') and last_cp is not None:
                x1, y1 = 2 * cx - last_cp[0], 2 * cy - last_cp[1]
            else:
                x1, y1 = cx, cy
            pts.extend(cubic((cx, cy), (x1, y1), (x2, y2), (x, y)))
            last_cp = (x2, y2); cx, cy = x, y; last_cmd = cmd
        elif cmd in ('Q', 'q'):
            x1, y1, x, y = [float(tokens[i+k]) for k in range(4)]; i += 4
            if cmd == 'q':
                x1 += cx; y1 += cy; x += cx; y += cy
            pts.extend(quad((cx, cy), (x1, y1), (x, y)))
            last_cp = (x1, y1); cx, cy = x, y; last_cmd = cmd
        elif cmd in ('A', 'a'):
            rx, ry, phi = float(tokens[i]), float(tokens[i+1]), float(tokens[i+2])
            fa, fs = int(float(tokens[i+3])), int(float(tokens[i+4]))
            x2, y2 = float(tokens[i+5]), float(tokens[i+6]); i += 7
            if cmd == 'a':
                x2 += cx; y2 += cy
            pts.extend(arc_points(cx, cy, rx, ry, phi, fa, fs, x2, y2))
            cx, cy = x2, y2; last_cmd = cmd; last_cp = None
        else:
            raise ValueError(f'Unsupported path command {cmd!r}')
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    return min(xs), min(ys), max(xs) - min(xs), max(ys) - min(ys)

def elem_bbox(el):
    t = lt(el.tag)
    if t == 'rect':
        return (
            float(el.attrib.get('x', 0)),
            float(el.attrib.get('y', 0)),
            float(el.attrib.get('width', 0)),
            float(el.attrib.get('height', 0)),
        )
    if t == 'circle':
        cx, cy, r = float(el.attrib['cx']), float(el.attrib['cy']), float(el.attrib['r'])
        return (cx - r, cy - r, 2 * r, 2 * r)
    if t == 'path':
        return path_bbox(el.attrib['d'])
    if t == 'g':
        boxes = [elem_bbox(c) for c in el if lt(c.tag) in ('path', 'rect', 'circle')]
        x0 = min(b[0] for b in boxes)
        y0 = min(b[1] for b in boxes)
        x1 = max(b[0] + b[2] for b in boxes)
        y1 = max(b[1] + b[3] for b in boxes)
        return (x0, y0, x1 - x0, y1 - y0)
    raise ValueError(f'Unsupported element tag {t}')

def extract_line_colors(root):
    style_text = next(e for e in root.iter() if lt(e.tag) == 'style').text
    stroke_by_cls = {}
    for m in re.finditer(r'([^{]+)\{([^}]*)\}', style_text):
        sels = [s.strip() for s in m.group(1).split(',')]
        sm = re.search(r'stroke:\s*([^;]+)', m.group(2))
        if sm:
            for s in sels:
                stroke_by_cls[s] = sm.group(1).strip()
    colors = {}
    for layer in root:
        lid = layer.attrib.get('id')
        if lid and lid.startswith('Line_'):
            route = next((c for c in layer if (c.attrib.get('id') or '').lower().startswith('route')), None)
            if route is not None:
                rel = route if lt(route.tag) in ('path', 'line') else list(route)[0]
                cls = '.' + rel.attrib.get('class', '')
                colors[lid] = stroke_by_cls[cls]
    return colors

def main():
    os.makedirs(DATA_DIR, exist_ok=True)
    os.makedirs(PUBLIC_MAP_DIR, exist_ok=True)
    os.makedirs(PUBLIC_EMBLEMS_DIR, exist_ok=True)

    tree = ET.parse(SVG_PATH)
    root = tree.getroot()
    line_colors = extract_line_colors(root)

    # Index source images by Chinese station name
    img_by_name = {}
    for fname in sorted(os.listdir(IMG_DIR)):
        if not fname.lower().endswith('.jpg'):
            continue
        stem = os.path.splitext(fname)[0]
        _, name = stem.split('-', 1)
        if name in img_by_name:
            raise RuntimeError(f'Duplicate image name: {name}')
        img_by_name[name] = fname

    lines_json = []
    for layer_id, line_id, display_name, short_label, sys_type in LINE_META:
        lines_json.append({
            'lineId': line_id,
            'svgLayerId': layer_id,
            'displayName': display_name,
            'shortLabel': short_label,
            'color': line_colors[layer_id],
            'systemType': sys_type,
            'fareNote': '独立计费，暂不纳入地铁线网票价与路径规划' if sys_type == 'yunba' else None,
        })

    stations = []
    missing_slugs = []

    def make_bbox_obj(b):
        return {
            'x': round(b[0], 2),
            'y': round(b[1], 2),
            'width': round(b[2], 2),
            'height': round(b[3], 2),
        }

    # 1. Regular 208 metro stations
    for layer in root:
        lid = layer.attrib.get('id')
        if not lid or not lid.startswith('Line_') or lid == 'Line_YB':
            continue
        for ch in layer:
            kids = list(ch)
            if lt(ch.tag) != 'g' or not kids or kids[0].attrib.get('class') != 'cls-5':
                continue
            gid = ch.attrib['id']
            disp = ch.attrib.get('data-name') or gid
            if gid not in METRO_ID_MAP:
                missing_slugs.append(('regular', lid, gid, disp))
                continue
            sid = METRO_ID_MAP[gid]
            first = kids[0]
            has_name = any((k.attrib.get('data-name') in ('NAME', '站名') or (k.attrib.get('id') or '').startswith(('NAME', '站名'))) for k in kids[1:])
            has_logo = any((k.attrib.get('data-name') == 'LOGO' or (k.attrib.get('id') or '').startswith('LOGO')) for k in kids[1:])
            src_img = img_by_name[disp]
            stations.append({
                'stationId': sid,
                'svgElementId': gid,
                'svgContainer': lid,
                'displayName': disp,
                'category': 'metro',
                'isInterchange': False,
                'lines': [LAYER_TO_LINE_ID[lid]],
                'linesStatus': 'verified-from-svg',
                'linesVerifiedDate': SVG_VERIFIED_DATE,
                'transferNote': None,
                'hubType': None,
                'plateTag': lt(first.tag),
                'hasNameLogoSubgroups': bool(has_name and has_logo),
                'bbox': make_bbox_obj(elem_bbox(first)),
                'imagePath': f'/emblems/{sid}.jpg',
                'sourceImageFile': f'assets/source/image/{src_img}',
            })

    # 2. Interchange 40 metro stations
    ic = root.find(".//*[@id='Interchange']")
    for ch in ic:
        kids = list(ch)
        first = kids[0] if kids else None
        if first is not None and first.attrib.get('class') == 'cls-5':
            entries = [('DIRECT', ch.attrib['id'], ch)]
        else:
            entries = [(ch.attrib['id'], ch.attrib['id'], sub) for sub in kids]
        for container_key, container_label, sub in entries:
            gid = sub.attrib['id']
            if gid in ('西北工业大学_both_owned_by_5_6', '井上村_First_belong_to_Line_10', '西安工大·武德路_First_belong_to_Line_14', '祝村_First_belong_to_Line_15'):
                disp = gid.split('_')[0]
            else:
                disp = sub.attrib.get('data-name') or gid
            if disp not in INTERCHANGE_LINES_BY_NAME:
                raise RuntimeError(f'Missing author-verified interchange lines for: {disp}')
            if gid not in METRO_ID_MAP:
                missing_slugs.append(('interchange', container_label, gid, disp))
                continue
            sid = METRO_ID_MAP[gid]
            sk = list(sub)
            sf = sk[0]
            has_name = any((k.attrib.get('data-name') in ('NAME', '站名') or (k.attrib.get('id') or '').startswith(('NAME', '站名'))) for k in sk[1:])
            has_logo = any((k.attrib.get('data-name') == 'LOGO' or (k.attrib.get('id') or '').startswith('LOGO')) for k in sk[1:])
            src_img = img_by_name[disp]
            transfer_note = '可出站换乘高新云巴（独立计费）' if disp in YB_TRANSFER_METRO_NAMES else None
            svg_container = f'Interchange/{container_label}' if container_key != 'DIRECT' else 'Interchange'
            stations.append({
                'stationId': sid,
                'svgElementId': gid,
                'svgContainer': svg_container,
                'displayName': disp,
                'category': 'metro',
                'isInterchange': True,
                'lines': INTERCHANGE_LINES_BY_NAME[disp],
                'linesStatus': 'verified-by-author',
                'linesVerifiedDate': INTERCHANGE_VERIFIED_DATE,
                'transferNote': transfer_note,
                'hubType': None,
                'plateTag': lt(sf.tag),
                'hasNameLogoSubgroups': bool(has_name and has_logo),
                'bbox': make_bbox_obj(elem_bbox(sf)),
                'imagePath': f'/emblems/{sid}.jpg',
                'sourceImageFile': f'assets/source/image/{src_img}',
            })

    # 3. Line_YB 18 stations
    yb = root.find(".//*[@id='Line_YB']")
    for ch in yb:
        gid = ch.attrib.get('id')
        if lt(ch.tag) != 'g' or gid == 'Route-14':
            continue
        if gid not in YB_ID_MAP:
            missing_slugs.append(('yunba', 'Line_YB', gid, gid))
            continue
        sid = YB_ID_MAP[gid]
        marker = next(k for k in ch if lt(k.tag) == 'circle')
        transfer_note = '可出站换乘西安地铁（独立计费）' if gid in YB_TRANSFER_METRO_NAMES else '高新云巴独立计费，暂不纳入地铁票价与路径规划'
        stations.append({
            'stationId': sid,
            'svgElementId': gid,
            'svgContainer': 'Line_YB',
            'displayName': gid,
            'category': 'yunba',
            'isInterchange': gid in YB_TRANSFER_METRO_NAMES,
            'lines': ['line-yb'],
            'linesStatus': 'verified-from-svg',
            'linesVerifiedDate': SVG_VERIFIED_DATE,
            'transferNote': transfer_note,
            'hubType': None,
            'plateTag': 'circle',
            'hasNameLogoSubgroups': False,
            'bbox': make_bbox_obj(elem_bbox(marker)),
            'imagePath': None,
            'sourceImageFile': None,
        })

    # 4. NOTE 6 transport hub icons
    note = root.find(".//*[@id='NOTE']")
    for ch in note:
        gid = ch.attrib.get('id')
        if gid not in HUB_ID_MAP:
            continue
        sid, disp, hub_type = HUB_ID_MAP[gid]
        stations.append({
            'stationId': sid,
            'svgElementId': gid,
            'svgContainer': 'NOTE',
            'displayName': disp,
            'category': 'hub',
            'isInterchange': False,
            'lines': [],
            'linesStatus': 'not-applicable',
            'linesVerifiedDate': None,
            'transferNote': '交通枢纽图标（枢纽详情待后续阶段补充）',
            'hubType': hub_type,
            'plateTag': 'none',
            'hasNameLogoSubgroups': False,
            'bbox': make_bbox_obj(elem_bbox(ch)),
            'imagePath': None,
            'sourceImageFile': None,
        })

    if missing_slugs:
        print('MISSING SLUGS:')
        for m in missing_slugs:
            print(' ', m)
        raise SystemExit(1)

    # Validate uniqueness and exact counts
    ids = [s['stationId'] for s in stations]
    svg_ids = [s['svgElementId'] for s in stations]
    if len(ids) != len(set(ids)):
        dups = [k for k, v in Counter(ids).items() if v > 1]
        raise RuntimeError(f'Duplicate stationIds: {dups}')
    if len(svg_ids) != len(set(svg_ids)):
        dups = [k for k, v in Counter(svg_ids).items() if v > 1]
        raise RuntimeError(f'Duplicate svgElementIds: {dups}')
    assert all(re.match(r'^[a-z0-9-]+$', sid) for sid in ids), 'Non-ASCII stationId found!'

    counts = Counter(s['category'] for s in stations)
    assert counts['metro'] == 248, f"Expected 248 metro, got {counts['metro']}"
    assert counts['yunba'] == 18, f"Expected 18 yunba, got {counts['yunba']}"
    assert counts['hub'] == 6, f"Expected 6 hub, got {counts['hub']}"

    # Write JSON files (UTF-8, 2-space indent, no comments)
    with open(os.path.join(DATA_DIR, 'lines.json'), 'w', encoding='utf-8') as f:
        json.dump(lines_json, f, ensure_ascii=False, indent=2)
    with open(os.path.join(DATA_DIR, 'stations.json'), 'w', encoding='utf-8') as f:
        json.dump(stations, f, ensure_ascii=False, indent=2)

    # Copy authoritative SVG verbatim to public/map/ (read-only source untouched)
    dest_svg = os.path.join(PUBLIC_MAP_DIR, 'xian-metro-station-emblems.svg')
    shutil.copy2(SVG_PATH, dest_svg)

    # Copy 248 JPG images verbatim only when not already optimized, or let
    # scripts/optimize_emblems.ps1 generate resized web copies in public/emblems/.
    # Here we copy only missing files so existing optimized copies are preserved unless --force-raw is passed.
    import sys
    force_raw = '--force-raw' in sys.argv
    copied = 0
    for s in stations:
        if s['sourceImageFile']:
            src = os.path.join(ROOT, s['sourceImageFile'].replace('/', os.sep))
            dst = os.path.join(PUBLIC_EMBLEMS_DIR, f"{s['stationId']}.jpg")
            if force_raw or not os.path.exists(dst):
                shutil.copy2(src, dst)
                copied += 1

    print(f'Wrote src/data/lines.json ({len(lines_json)} lines)')
    print(f'Wrote src/data/stations.json ({len(stations)} entries: {dict(counts)})')
    print(f'Copied SVG -> {dest_svg}')
    print(f'Synced {copied} raw JPG emblems -> {PUBLIC_EMBLEMS_DIR} (run scripts/optimize_emblems.ps1 to optimize)')

if __name__ == '__main__':
    main()
