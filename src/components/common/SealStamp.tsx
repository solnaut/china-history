import { motion, useReducedMotion } from 'framer-motion'

export function SealStamp({ name, active = true, variant = 'zhuwen', landed = false }:
  {name:string; active?:boolean; variant?:'zhuwen'|'baiwen'; landed?:boolean}) {
  const reduced = useReducedMotion()
  const letters = [...name].slice(0,4)
  return <motion.svg className={'seal-stamp '+variant+(!active ? ' seal-dim' : '')}
    viewBox="0 0 56 56" aria-hidden="true"
    initial={landed && !reduced ? {scale:1.6,rotate:-12,opacity:0.25} : false}
    animate={{scale:1,rotate:-3,opacity:1}}
    transition={{type:'spring',stiffness:290,damping:19}}>
    <path className="seal-field" d="M5 3.6 19 4.4 29 3 50 4.6 52 13 51.2 29 52.6 49 43 51.8 10.4 51 4.3 48.6 4.7 33 3 20Z"/>
    <path className="seal-edge" d="M9 8.5 22 9 32 7.8 46.5 9 47.2 23 46.3 35 47.1 46 37.1 47.6 11 46.8 8.4 44 8.2 23Z"/>
    {letters.length <= 2 ? letters.map((letter,i) => <text key={i} x="28" y={letters.length===1?33:22+i*20} className={letters.length===1?'seal-single':''}>{letter}</text>) :
      letters.map((letter,i)=><text key={i} x={i<2?37:19} y={22+i%2*20}>{letter}</text>)}
  </motion.svg>
}

