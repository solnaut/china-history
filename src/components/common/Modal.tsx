import { useEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

export function Modal({name,close,children,className=''}:{name:string;close:()=>void;children:ReactNode;className?:string}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  },[])
  return <dialog ref={ref} className={'museum-dialog '+className} aria-labelledby={titleId}
    onCancel={event=>{event.preventDefault();close()}}
    onClick={event=>{
      if(event.target!==ref.current) return
      const bounds = ref.current.getBoundingClientRect()
      if(event.clientX<bounds.left || event.clientX>bounds.right || event.clientY<bounds.top || event.clientY>bounds.bottom) close()
    }}>
    <div className="dialog-heading"><h2 id={titleId}>{name}</h2><button className="icon-button" onClick={close} aria-label="关闭"><X size={19}/></button></div>
    {children}
  </dialog>
}

