import type { Diagram, EraId, TopicNode } from '../types/history'

type TopicRow = [string,string,EraId,string,string?]
const nodes = (rows: TopicRow[]): TopicNode[] => rows.map(([id,title,eraId,note,parents]) =>
  ({id,title,eraId,note,previous:parents?.split(' ') ?? []}))
export const inventions = nodes([
 ['bronze','合范铸铜','xia','以陶范与泥芯营造礼器的外形和内腔。'],
 ['oracle','甲骨刻辞','shang','卜问记录连接书写、祭祀与历日。','bronze'],
 ['lacquer','漆艺与木胎','warring-states','湿润墓葬保留漆器，纹样与胎体能揭示区域生产。'],
 ['irrigation','分水灌溉','warring-states','都江堰借地势调配来水与泥沙。'],
 ['standard','标准量器','qin','权与量器铭文在地方实践统一尺度。','bronze'],
 ['paper','植物纤维造纸','eastern-han','蔡伦献改进工艺，纸的实物出现更早。'],
 ['seismograph','候风地动仪','eastern-han','张衡以机械触发指示震动来源方向，原机已佚。','bronze'],
 ['pi','圆周率密率','northern-southern','祖冲之给出密率355/113与上下限。'],
 ['canals','运河分段工程','sui','结合自然水系与人工河道组织漕粮。','irrigation'],
 ['woodblock','雕版印刷','tang','咸通九年《金刚经》为有明确刊印日期的实物。','paper'],
 ['porcelain','青瓷烧制','northern-song','汝窑釉色与窑温、气氛及釉层有关。'],
 ['movable','胶泥活字','northern-song','沈括记录制字、排字和卸字流程。','woodblock'],
 ['compass','指南针与磁偏角','northern-song','沈括记录磁针常微偏东。','standard'],
 ['gunpowder','火药配方见于兵书','northern-song','《武经总要》保留火药用于军备的史料。'],
 ['ship','水密隔舱','southern-song','泉州后渚宋船等保留木船隔舱结构。'],
 ['calendar','授时历','yuan','精密观测与历算推动改历。','pi'],
 ['ocean','跨洋下西洋航路','ming','分程利用季风、港口接续和记载航向。','compass ship'],
 ['cartography','实地山川调查','ming','徐霞客沿山地水系连续记录见闻。','irrigation'],
 ['steam','蒸汽轮船制造','qing','福州船政等近代工业机构引入并实践本地造船。','ship'],
 ['satellite','人造地球卫星','modern','东方红一号联合火箭、跟踪与无线电。','calendar'],
 ['station','空间站舱段组装','modern','核心舱和实验舱在轨形成三舱基本构型。','satellite'],
])
export const schools = nodes([
 ['ritual','礼乐与政治秩序','western-zhou','册命、祖先祭祀与等级礼仪维持周室关系。'],
 ['ru','孔门儒学','spring-autumn','在礼的实践中讨论仁与自我修养。','ritual'],
 ['dao','老庄传统','warring-states','从无为、自然与身心处境反观治理。'],
 ['mo','墨家','warring-states','兼爱、非攻与节用回应战争与资源消耗。','ritual'],
 ['law','法家','warring-states','法令、权势与任官术各自解决国家动员问题。','ritual'],
 ['military','兵家','spring-autumn','用地形、情报与算计降低战争的不确定。'],
 ['huang-lao','黄老','western-han','早汉治术中以清静少扰与法度配合。','dao law'],
 ['han-classics','汉代经学','western-han','五经博士、章句与师法传递经典。','ru'],
 ['xuan','魏晋玄学','jin-sixteen','借有无、本末和名教自然讨论经典。','dao ru'],
 ['buddhism','汉译佛典传统','eastern-han','外来经典的汉译形成新的术语与共同体。'],
 ['chan','禅宗谱系','tang','师承与寺院改革推动多条禅法传统。','buddhism'],
 ['neo','宋代程朱理学','southern-song','以格物、理气和书院教学重构儒学。','han-classics ru'],
 ['mind','陆王心学','ming','从内在道德判断与知行实践论学。','neo'],
 ['kaozheng','清代考据','qing','以训诂、版本、金石和校勘重订经史材料。','han-classics neo'],
 ['jing-shi','经世学','qing','考察漕运、水利、军政与世界地理。','han-classics'],
 ['new-culture','新文化运动','modern','白话文与公共批评改造现代中文写作。','jing-shi'],
])
export const diagrams: Diagram[] = [
 {id:'dujiangyan',title:'都江堰分水',kind:'剖面',labels:['岷江','鱼嘴','内江','外江','飞沙堰','宝瓶口'],note:'从分流、溢排、引水三个机制阅读长期演变的工程。'},
 {id:'red-cliffs',title:'赤壁火攻',kind:'线路',labels:['联军','火船','曹军船阵','岸上营寨','顺风方向'],note:'传记所载行动的空间关系；具体战场存在不同考证。'},
 {id:'hongmen',title:'鸿门宴座次',kind:'座次',labels:['东向：项羽、项伯','南向：范增','北向：刘邦','西向：张良'],note:'依据《史记》座向，席位朝向与平面位置需对应。'},
 {id:'canal',title:'大运河水系',kind:'线路',labels:['黄河','淮河','通济渠','江南河','通惠河','会通河'],note:'并读隋唐东西向连接与元明京杭南北干线。'},
 {id:'exam',title:'明清科举五级',kind:'流程',labels:['县试','院试（含府试前置）','乡试','会试','殿试'],note:'以明清常见路径表示；童试通常分县、府、院，实际资格与流程随时地变化。'},
 {id:'printing',title:'活字印刷',kind:'流程',labels:['刻字','烧硬','排版','印刷','回收'],note:'据《梦溪笔谈》；胶泥技术与后世木活字和金属活字有材料差异。'},
 {id:'city-axis',title:'长安里坊与紫禁城中轴',kind:'对照',labels:['里坊','东西市','朱雀大街','午门','太和殿','北部宫苑'],note:'比较城市分区与宫殿礼仪空间两个不同尺度。'},
 {id:'fleet',title:'郑和船队与哥伦布船队',kind:'对照',labels:['1405年首航','印度洋季风','使节与补给','1492年首航','大西洋信风','三艘船'],note:'以可核航路、目标与组织方式比较；宝船尺寸仍有争议。'},
]

