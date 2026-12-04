import { preQin } from './preQin'
import { qinHan } from './qinHan'
import { weiJinSuiTang } from './weiJinSuiTang'
import { songYuanMingQing } from './songYuanMingQing'
import { modern } from './modern'
import type { HistoryEvent } from '../../types/history'

export const events = [...preQin,...qinHan,...weiJinSuiTang,...songYuanMingQing,...modern]
  .sort((a,b) => a.year - b.year)
export const eventById = Object.fromEntries(events.map(event => [event.id,event])) as Record<string,HistoryEvent>

// Only supported sequences are listed here. A link can also mark an institutional precursor.
const causalLinks = [
  'yu-flood qi-succession','qi-succession gan-battle','qi-succession taikang','erlitou-rise erlitou-bronze',
  'mingtiao eryigang','pangeng-move fuhao-tomb','pangeng-move oracle-bones',
  'muye chengzhou','muye zhou-enfeoff','republic-zhou zhou-xuan','west-zhou-end east-move','east-move kuiqiu','east-move three-jin',
  'sunwu-wu wu-chu','kongzi-travel kongzi-return','qin-takes-ying quyuan-exile',
  'chengpu three-jin','shangyang-reform changping','shangyang-reform qin-unify','changping qin-unify','dujiangyan qin-unify',
  'qin-unify qin-standard','qin-unify qin-wall','qin-death dazexiang','dazexiang hongmen','hongmen han-rise',
  'han-rise seven-states','zhangqian-first hexi','shiji ban-gu-history','wang-mang east-han-rise',
  'wang-mang wangjing','cailun-paper movable-type','zhang-heng-sky seismometer',
  'yellow-turbans red-cliffs','red-cliffs wei-rise','red-cliffs shu-start','red-cliffs wu-emperor',
  'wei-rise shu-start','shu-start yiling','yiling northern-expedition','yiling wu-emperor','wu-emperor jin-unify',
  'jin-unify yongjia-flight','yongjia-flight jin-east','jin-east lanting','jin-east feishui','jin-east liu-song',
  'tao-return tao-field-poems','liu-hui-circle zu-pi',
  'wei-unite equal-field','equal-field wei-luoyang','equal-field sui-rise','sui-rise sui-law','sui-rise sui-chen',
  'sui-chen sui-canal','sui-korea tang-rise','sui-canal tang-rise','tang-rise xuanzang-west','tang-rise wu-zhou',
  'an-lushan dufu-chengdu','an-lushan two-taxes','bai-jiangzhou tang-poetry','later-liang later-tang','sixteen-prefectures chanyuan',
  'later-zhou-canal chenqiao','south-tang song-conquers-tang','chenqiao song-conquers-tang',
  'movable-type dream-pool','qingli wang-reform','wang-reform su-huangzhou','zhuxi-academy yuan-exam',
  'jingkang yellow-south','jingkang yuefei-war','yuefei-war shaoxing-peace','jingkang yamen',
  'yuan-rise yuan-capital','yuan-rise yamen','yuan-capital tonghui','red-turban-yuan ming-rise',
  'ming-rise zhenghe-sails','ming-rise ming-capital','yuan-drama yuanqu-print','longchang yangming-discourses',
  'ming-survey single-whip','xu-travel xu-print','shenyang-qing qing-pass','albazin nerchinsk',
  'cao-novel cao-print','humen nanjing-treaty','taiping-capital taiping-end','xinhai republic-1912',
  'may-fourth cpc-founding','cpc-founding zunyi','marco-polo-bridge prc-founding',
  'prc-founding qian-return','qian-return dongfanghong','dongfanghong space-station',
  'reform-1978 wto-2001','hongkong-joint hongkong-1997',
]
for (const link of causalLinks) {
  const [cause,effect] = link.split(' ')
  eventById[cause].effects.push(effect)
  eventById[effect].causes.push(cause)
}

