import { useState } from 'react'
import { Choices, Exhibition, type AtlasLinks } from '../common/Exhibition'
import { FiveTrackMatrix } from './FiveTrackMatrix'
import { InteractiveDiagrams } from './InteractiveDiagrams'
import { TrendsAndLineage } from './TrendsAndLineage'

export function PanoramicMatrixView({ diagramId, ...links }: AtlasLinks & { diagramId?: string }) {
  const [view, setView] = useState(diagramId ? 1 : 0)
  return <Exhibition title="五线全景" subtitle="同读王朝、政事、思想、技艺与域外纪年"
    navigation={<Choices label="五线全景视图" items={['五线并排全景', '格物微图解', '国运曲线与思想技艺谱']} active={view} onChange={setView}/>}>
    {view === 0 ? <FiveTrackMatrix {...links}/> : view === 1 ?
      <InteractiveDiagrams initialId={diagramId} onEvent={links.onEvent}/> : <TrendsAndLineage onEra={links.onEra}/>}
  </Exhibition>
}
