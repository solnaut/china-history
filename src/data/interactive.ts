import type { CompassQuestion, IdentityCard, Scenario } from '../types/history'
import { eventById } from './events'
import { worldEvents } from './world'

type ChoiceRow = [string,string,string,string]
const scenarioRows: [string,string,string,ChoiceRow,ChoiceRow][] = [
 ['first-rule','shangyang-reform','秦廷打算重写赏罚，你会怎样面对旧宗室与新军户？',
  ['推军功爵','士兵可望凭战功改换地位，旧宗室失去独占。','军役与刑法更加紧密，普通家庭也承担更高风险。','史实采用军功授爵，并以编户和连坐配套。'],
  ['分地区试行','可以从边县先看效果，旧宗室有较长缓冲。','地方制度若长期并行，调兵与计功可能彼此冲突。','史实中变法有先后两阶段，但政策并非仅在一个边郡试点。']],
 ['county','qin-unify','六国新附，你在秦廷向皇帝提交地方治理方案。',
  ['广设郡县','中央可派官换防，让法令通过同一渠道传达。','遥远郡县更看重道路与文书能否及时维持。','秦采郡县治理，汉初后来郡国并行。'],
  ['分封宗亲','近亲在新地有动员动力，朝廷管辖距离缩短。','继承数代后，封国可能与中央争兵权、税权。','秦廷确有分封建议，最终未采其为主要方案。']],
 ['envoy','zhangqian-first','远途被扣后你终于脱身，怎样完成使命？',
  ['继续寻找月氏','能获得盟友意向和当地地理信息，但回程仍危险。','即使没有盟约，后续出使也可据此挑选路线。','张骞继续西行，月氏未同意联合攻匈奴。'],
  ['径行返汉','较早向朝廷报告被扣一事，也少一次跨境风险。','朝廷仍需派别人了解中亚商路和政局。','这是假设；史实首次出使逾十年才回。']],
 ['river-front','red-cliffs','曹军沿江逼近，你在江东参加战守讨论。',
  ['与刘备联结迎战','需要共用渡口、情报和船只。','若击退曹军，盟友随后仍须讨论荆州控制。','孙刘联军最终迎战，战后又为荆州发生争端。'],
  ['留兵守江东','可集中照应核心岸段，短期减少远战消耗。','上游若无牵制，守军须同时应付水陆两向压力。','江东内部有主降及主战争论，孙权决定作战。']],
 ['grand-water','sui-canal','新都催要粮食，你可以递交两种施工次序。',
  ['短期打通干渠','较早获得漕运收益，工役却同时集中。','若征发与其他工程叠加，地方抗压能力会降低。','隋组织大规模开凿，后世继续使用并改造。'],
  ['分季疏浚旧渠','可以留更多劳力耕作，关键路段迟些通航。','新都建设物料要先支付较高陆运成本。','这是分期假设；实际也利用过既有水道。']],
 ['fair-tax','two-taxes','战后逃户增多，旧籍里的人找不到了，眼下税粮怎样收？',
  ['按现住登记和资产征纳','当季征收基础更接近实情。','若估价权没有约束，税负会在地方重新失衡。','两税法取现居为簿并考虑贫富，后来仍有加派。'],
  ['先清理旧丁籍','能维持旧制连续，登记成本高。','迁徙持续时，国家收入易再度脱离现实。','这一方案为假设；唐廷最终推行两税。']],
 ['border-peace','chanyuan','双方军队在黄河附近对峙，出战和议和各有代价。',
  ['订约并开放交往','边线较快稳定，宋朝需长期交付财物。','互市与使节制度可给下一次争端增加谈判渠道。','宋辽订盟后持续大体和平百余年。'],
  ['以战场胜负决断','短期要加派军粮与骑兵，对方也能寻求纵深。','可能改变条约筹码，也可能拖长边民的迁徙。','宋在前线取得局部优势后转向议和。']],
 ['spring-loan','wang-reform','春播前农户手里没钱，你是奉命执行新法的县吏。',
  ['逐户问需后发放官贷','借款到手可能减少高息私债，行政核查更费时。','程序若公开，容易形成稳定渠道；没有复核便可能选择性放贷。','青苗法意在救急，执行中有强配等争议。'],
  ['由官府只开常平粮仓','遇灾可以减小饥荒，平年没有新的借贷途径。','私贷可能继续主导，也免去新增官贷损失。','宋已有常平仓，新法把部分资源用于季节性借贷。']],
 ['grain-route','tonghui','粮船由通州进入大都，你要选择怎样节省最后一程。',
  ['修渠并分段设闸','耗资修建，京城内水面可接收大宗漕粮。','长期需协调泉源、泥沙和航道维护。','郭守敬引泉济渠，通惠河通航。'],
  ['增加短驳车队','见效快但城外道路承受更大压力。','雨季运输价格与城市粮价联系更紧。','修渠以前有陆运转输，元代寻求将船直接接近城中。']],
 ['ocean','zhenghe-sails','港口季风窗口将到，宫廷在衡量大型舰队的派遣。',
  ['派官方船队远航','规模足以运送使节与礼品，地方造船和补给负担上升。','航程可留下系统记载，长期要靠持续财政投入。','明初派郑和船队多次出使，后来政策与支出方向变化。'],
  ['支持小型商业船队','直接财政成本较低，但统一外交任务更难完成。','各港交易网络仍可发展，海难和争端更多由商人承担。','明初海贸有朝贡和限制并行的制度，船队属官方派遣。']],
 ['silver-tax','single-whip','县廷要简化差役，你如何面对银两与粮价变化？',
  ['合并折银','清册统一，州县容易核对缴纳。','粮价跌时，为交同样银额可能要出售更多粮食。','一条鞭推广合并赋役，实际仍有地区和税目差异。'],
  ['保留因地实物征收','部分农户可以直接交纳，县仓与运输管理繁琐。','道路和储粮成本仍高，地方弹性与不一致并存。','原有实物和差役征收未在所有地方同时取消。']],
 ['first-modern','reform-1978','地方农户提议调整生产安排，县里需要决定试行尺度。',
  ['选择小范围试点','收入、产量和预期可以通过一两个生产周期比较。','经验传播后，需同步考虑合同、救济与公共设施。','改革中一些地方先探索，之后逐步推广。'],
  ['等待统一办法后推广','初期更便于使用统一核算口径。','地方困难各异，等待机会成本可能越来越大。','后来确有全国政策确认，但未等统一文件才出现所有探索。']],
]
export const scenarios: Scenario[] = scenarioRows.map(([id,eventId,premise,...choices]) => ({
  id,eventId,eraId:eventById[eventId].eraId,title:eventById[eventId].title+' · 当时如何选',premise,
  choices:choices.map(([title,immediate,longTerm,comparison]) => ({title,immediate,longTerm,comparison})),
}))

export const identities: IdentityCard[] = [
 {lifeId:'pre-qin',title:'洛邑铜器作坊学徒',home:'洛水北岸的夯土院落',skill:'辨认范片接缝与火候',dilemma:'铸有姓名的礼器送走后，谁会记住工匠？'},
 {lifeId:'qin-han',title:'敦煌邮置书佐',home:'绿洲边的驿舍',skill:'识读木简，按时登记马匹与文书',dilemma:'烽燧来信与过夜运粮队同时抵达，如何分配人手？'},
 {lifeId:'wei-jin',title:'过江侨户的织者',home:'建康附近新聚落',skill:'将北方旧花纹织进当地麻布',dilemma:'留在侨籍能维持旧交，归入土籍有利谋田。'},
 {lifeId:'sui-tang',title:'长安西市香料商',home:'西市邻里的店房',skill:'认香、验重、撮合不同语言的商客',dilemma:'坊门快关了，远来的货船仍未卸完。'},
 {lifeId:'song',title:'泉州番货行抄簿人',home:'港桥附近租屋',skill:'记录瓷器数量与不同货币折算',dilemma:'季风就要转向，船主要求推迟结账。'},
 {lifeId:'yuan',title:'通惠河水闸工',home:'大都东南堤岸',skill:'观察水位，掌握开闸时机',dilemma:'漕船待进城，附近农户也要引水。'},
 {lifeId:'ming',title:'景德镇窑匠',home:'昌江边窑棚',skill:'看釉色、匣钵与窑火',dilemma:'官样器交货紧，商船又开出更高货价。'},
 {lifeId:'qing',title:'广州茶货评级伙计',home:'广州西关市街',skill:'按产地、干燥和香气给茶分级',dilemma:'出口行要稳定等级，今年雨季却延长了。'},
 {lifeId:'republic',title:'上海报馆排字工',home:'闸北的里弄住房',skill:'在铅字柜中快速拣字',dilemma:'截稿在即，两路来电对同一消息说法不同。'},
 {lifeId:'contemporary',title:'社区博物馆档案员',home:'一座快速扩张的交通枢纽城',skill:'整理口述史、旧物与地图',dilemma:'两位老居民记得的同一条街，名字和走向都不一样。'},
]

const pairings: [string,number][] = [
 ['yu-flood',-2055],['erlitou-rise',-1792],['mingtiao',-1550],['pangeng-move',-1274],['fuhao-tomb',-1200],['muye',-1040],
 ['west-zhou-end',-776],['east-move',-753],['kuiqiu',-612],['kongzi-travel',-490],['three-jin',-399],['shangyang-reform',-347],
 ['dujiangyan',-264],['qin-unify',-218],['han-rise',-202],['zhangqian-first',-146],['hexi',-133],['cailun-paper',105],
 ['wu-emperor',224],['jin-unify',271],['feishui',378],['wei-luoyang',476],['sui-canal',610],['tang-rise',622],
 ['an-lushan',750],['later-liang',911],['chanyuan',1000],['wang-reform',1066],['shaoxing-peace',1144],['yuan-rise',1271],
 ['zhenghe-sails',1405],['nerchinsk',1689],['humen',1839],['may-fourth',1919],['prc-founding',1949],['reform-1978',1978],
]
export const compass: CompassQuestion[] = pairings.map(([eventId,worldYear]) => {
  const event = eventById[eventId]
  const world = worldEvents.find(item => item.year === worldYear)!
  const answer = event.year === world.year ? '同年' : event.year < world.year ? '中国先' : '域外先'
  return {id:'compass-'+eventId,china:{year:event.year,title:event.title},world,answer,
    note:event.approximate ? '中国节点为约年或断代中的代表年份，按展签纪年比较。' : '按所列事件的公历年份比较；同年题不比较月日。'}
})

