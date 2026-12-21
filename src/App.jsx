import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import ReactFlow, {
  Background, Controls, MiniMap, Handle, Position, addEdge,
  useEdgesState, useNodesState, useReactFlow, ReactFlowProvider,
  MarkerType, BaseEdge, EdgeLabelRenderer, getSmoothStepPath
} from 'reactflow'
import dagre from 'dagre'
import { toPng } from 'html-to-image'
import {
  Plus, Download, Upload, Sun, Moon, Undo2, Redo2, Wand2, Trash2,
  Users, Network, Image as ImageIcon, Save, FolderOpen, X, Pencil,
  Link2, FileJson, ChevronDown, Eye, EyeOff
} from 'lucide-react'

const RELATION_TYPES = [
  ['love', '연애 / 애정', '#e879a9'],
  ['friend', '친구 / 우정', '#4d9bd6'],
  ['family', '가족', '#4eaa79'],
  ['respect', '호의 / 존경', '#d5a33c'],
  ['enemy', '적대 / 증오', '#df5b5b'],
  ['neutral', '중립 / 지인', '#9299a8'],
  ['complex', '복잡한 관계', '#9874cf'],
]
const defaultColor = '#4d9bd6'
const uid = () => `id_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
const blankProject = (name = '새 관계도') => ({
  id: uid(), name, characters: [], relationships: [], updatedAt: new Date().toISOString()
})
const initialProject = {
  ...blankProject('샘플 관계도'),
  characters: [
    { id: 'c1', name: '캐릭터 A', age: '24', detail: '차분한', image: '', x: 100, y: 100 },
    { id: 'c2', name: '캐릭터 B', age: '22', detail: '활발한', image: '', x: 430, y: 40 },
    { id: 'c3', name: '캐릭터 C', age: '25', detail: '무뚝뚝한', image: '', x: 430, y: 260 },
  ],
  relationships: [
    {
      id: 'r1',
      source: 'c1',
      target: 'c2',
      direction: 'mutual',
      type: 'friend',
      description: '오래된 친구',
      sourceCalls: 'B',
      targetCalls: 'A',
      sourceFeeling: '혐오함',
      targetFeeling: '신뢰함',
      color: '#4d9bd6'
    },
    {
      id: 'r2',
      source: 'c1',
      target: 'c3',
      direction: 'one-way',
      type: 'respect',
      description: '팬 → 아이돌 (C는 A를 모름)',
      sourceCalls: 'C 님',
      targetCalls: '',
      sourceFeeling: '동경함',
      targetFeeling: '',
      color: '#d5a33c'
    },
  ]
}

function CustomRelationshipEdge({
  id, sourceX, sourceY, targetX, targetY,
  sourcePosition, targetPosition, style, markerEnd, data
}) {
  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX, sourceY, sourcePosition,
    targetX, targetY, targetPosition,
  })

  const lines = data?.lines || []

  return (
    <>
      <BaseEdge id={id} path={edgePath} markerEnd={markerEnd} style={style} />
      {lines.length > 0 && (
        <EdgeLabelRenderer>
          <div
            className="nodrag nopan"
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              background: 'var(--panel)',
              color: 'var(--text)',
              border: `1px solid ${style?.stroke || 'var(--border, #444)'}`,
              borderRadius: 6,
              padding: '5px 8px',
              fontSize: 11,
              fontWeight: 600,
              lineHeight: 1.45,
              maxWidth: 210,
              textAlign: 'center',
              overflowWrap: 'anywhere',
              wordBreak: 'break-word',
              pointerEvents: 'none',
              boxShadow: '0 2px 8px rgba(0,0,0,0.18)',
            }}
          >
            {lines.map((line, idx) => (
              <div key={idx} style={{ marginTop: idx === 0 ? 0 : 4 }}>
                {line}
              </div>
            ))}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  )
}

const edgeTypes = { relationship: CustomRelationshipEdge }

function wrapText(text, maxLen = 16) {
  if (!text) return ''
  const result = []
  let current = ''
  for (const ch of text) {
    current += ch
    if (current.length >= maxLen) {
      result.push(current)
      current = ''
    }
  }
  if (current) result.push(current)
  return result.join('\n')
}

function CharacterNode({ data, selected }) {
  const theme = data.themeColor || ''
  const customStyle = theme
    ? {
        borderColor: theme,
        boxShadow: selected ? `0 0 0 2px ${theme}` : `0 4px 14px ${theme}33`,
        background: `linear-gradient(135deg, ${theme}22, var(--panel))`,
      }
    : undefined

  return (
    <div className={`character-node ${selected ? 'selected' : ''}`} style={customStyle}>
      <Handle type="target" position={Position.Top} style={theme ? { background: theme } : undefined} />
      <div className="avatar" style={theme ? { borderColor: theme } : undefined}>
        {data.image ? <img src={data.image} alt="" /> : <Users size={21} />}
      </div>
      <div className="node-copy">
        <strong>{data.name || '이름 없음'}</strong>
        <span>{[data.age && `${data.age}세`, data.detail].filter(Boolean).join(' · ') || '프로필 미입력'}</span>
      </div>
      <Handle type="source" position={Position.Bottom} style={theme ? { background: theme } : undefined} />
    </div>
  )
}

function makeNodes(chars) {
  return chars.map(c => ({
    id: c.id,
    type: 'character',
    position: { x: c.x ?? 80, y: c.y ?? 80 },
    data: {
      name: c.name,
      age: c.age,
      detail: c.detail,
      image: c.image,
      themeColor: c.themeColor || '',
    }
  }))
}
const nodeTypes = { character: CharacterNode }

function makeEdges(rels, showSecrets = true) {
  return rels.map(r => {
    const isOneWay = r.direction === 'one-way'
    const strokeColor = r.color || defaultColor

    const callsLine = [
      r.sourceCalls && `${r.sourceCalls} →`,
      !isOneWay && r.targetCalls && `← ${r.targetCalls}`
    ].filter(Boolean).join('  ')

    const lines = []
    if (callsLine) lines.push(callsLine)

    if (showSecrets) {
      if (r.sourceFeeling) lines.push(`속마음: ${r.sourceFeeling} →`)
      if (!isOneWay && r.targetFeeling) lines.push(`← 속마음: ${r.targetFeeling}`)
    }

    return {
      id: r.id,
      source: r.source,
      target: r.target,
      type: 'relationship',
      markerEnd: isOneWay
        ? { type: MarkerType.ArrowClosed, width: 22, height: 22, color: strokeColor }
        : undefined,
      style: {
        stroke: strokeColor,
        strokeWidth: 2.4,
        strokeDasharray: isOneWay ? '6 4' : undefined,
      },
      data: { relationshipId: r.id, lines }
    }
  })
}

    // 호칭과 속마음 사이, 속마음과 속마음 사이를 모두 \n 으로 줄바꿈
    const label = [callsLabel, ...feelingParts].filter(Boolean).join('\n')
    const strokeColor = r.color || defaultColor

    return {
      id: r.id,
      source: r.source,
      target: r.target,
      type: 'smoothstep',
      label,
      labelStyle: {
        fill: 'var(--text)',
        fontSize: 11,
        fontWeight: 600,
        whiteSpace: 'pre-line',
        lineHeight: 1.4,
      },
      labelBgStyle: { fill: 'var(--panel)', fillOpacity: 0.96 },
      labelBgPadding: [8, 6],
      labelBgBorderRadius: 6,
      markerEnd: isOneWay
        ? { type: MarkerType.ArrowClosed, width: 22, height: 22, color: strokeColor }
        : undefined,
      style: {
        stroke: strokeColor,
        strokeWidth: 2.4,
        strokeDasharray: isOneWay ? '6 4' : undefined,
      },
      data: { relationshipId: r.id }
    }
  })
}
function layoutNodes(nodes, edges, direction = 'LR') {
  const graph = new dagre.graphlib.Graph()
  graph.setDefaultEdgeLabel(() => ({}))
  graph.setGraph({ rankdir: direction, nodesep: 75, ranksep: 115, marginx: 30, marginy: 30 })
  nodes.forEach(n => graph.setNode(n.id, { width: 210, height: 76 }))
  edges.forEach(e => graph.setEdge(e.source, e.target))
  dagre.layout(graph)
  return nodes.map(n => {
    const p = graph.node(n.id)
    return { ...n, position: { x: p.x - 105, y: p.y - 38 } }
  })
}

function AppInner() {
  const [showNavigation, setShowNavigation] = useState(true)
  const [showSecrets, setShowSecrets] = useState(true)
  const [projects, setProjects] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('crm_projects') || 'null')
      return saved?.length ? saved : [initialProject]
    } catch { return [initialProject] }
  })
  const [activeId, setActiveId] = useState(() => projects[0]?.id || initialProject.id)
  const project = projects.find(p => p.id === activeId) || projects[0] || initialProject
  const [dark, setDark] = useState(() => localStorage.getItem('crm_dark') !== 'false')
  const [selectedEdge, setSelectedEdge] = useState(null)
  const [selectedNode, setSelectedNode] = useState(null)
  const [history, setHistory] = useState([])
  const [future, setFuture] = useState([])
  const [showProjects, setShowProjects] = useState(false)
  const [showCharacter, setShowCharacter] = useState(false)
  const [editingCharacter, setEditingCharacter] = useState(null)
  const [showRelationship, setShowRelationship] = useState(false)
  const [editingRelationship, setEditingRelationship] = useState(null)
  const [toast, setToast] = useState('')
  const canvasRef = useRef(null)
  const fileRef = useRef(null)
  const { fitView, getNodes, getEdges } = useReactFlow()

  const [nodes, setNodes, onNodesChange] = useNodesState(makeNodes(project.characters))
  const [edges, setEdges, onEdgesChange] = useEdgesState(makeEdges(project.relationships, showSecrets))

  useEffect(() => {
    setNodes(makeNodes(project.characters))
    setEdges(makeEdges(project.relationships, showSecrets))
    setSelectedEdge(null); setSelectedNode(null)
    setHistory([]); setFuture([])
  }, [activeId]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setEdges(makeEdges(project.relationships, showSecrets))
  }, [showSecrets, project.relationships, setEdges])

  useEffect(() => {
    localStorage.setItem('crm_projects', JSON.stringify(projects))
  }, [projects])
  useEffect(() => { localStorage.setItem('crm_dark', String(dark)) }, [dark])
  useEffect(() => { document.documentElement.dataset.theme = dark ? 'dark' : 'light' }, [dark])

  const notify = msg => { setToast(msg); window.setTimeout(() => setToast(''), 2600) }
  const replaceProject = useCallback((patch) => {
    setProjects(old => old.map(p => p.id === activeId ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p))
  }, [activeId])

  const commit = useCallback((nextChars, nextRels) => {
    const snapshot = { characters: project.characters, relationships: project.relationships }
    setHistory(h => [...h.slice(-39), snapshot]); setFuture([])
    replaceProject({ characters: nextChars, relationships: nextRels })
    setNodes(makeNodes(nextChars))
    setEdges(makeEdges(nextRels, showSecrets))
  }, [project, replaceProject, showSecrets, setNodes, setEdges])

  const syncPositions = useCallback(() => {
    const live = getNodes()
    const chars = project.characters.map(c => {
      const n = live.find(x => x.id === c.id)
      return n ? { ...c, x: n.position.x, y: n.position.y } : c
    })
    replaceProject({ characters: chars })
  }, [getNodes, project.characters, replaceProject])

  const undo = () => {
    if (!history.length) return
    const prev = history[history.length - 1]
    setFuture(f => [...f, { characters: project.characters, relationships: project.relationships }])
    setHistory(h => h.slice(0, -1))
    replaceProject(prev)
    setNodes(makeNodes(prev.characters)); setEdges(makeEdges(prev.relationships, showSecrets))
  }
  const redo = () => {
    if (!future.length) return
    const next = future[future.length - 1]
    setHistory(h => [...h, { characters: project.characters, relationships: project.relationships }])
    setFuture(f => f.slice(0, -1))
    replaceProject(next)
    setNodes(makeNodes(next.characters)); setEdges(makeEdges(next.relationships, showSecrets))
  }

  const onConnect = params => {
    if (!params.source || !params.target || params.source === params.target) return
    const rel = {
      id: uid(),
      source: params.source,
      target: params.target,
      direction: 'one-way', // 드래그로 연결하면 일방적 관계로 생성
      type: 'friend',
      description: '',
      sourceCalls: '',
      targetCalls: '',
      sourceFeeling: '',
      targetFeeling: '',
      color: defaultColor
    }
    commit(project.characters, [...project.relationships, rel])
    setEditingRelationship(rel); setShowRelationship(true)
  }
  const onEdgeClick = (_, edge) => {
    const rel = project.relationships.find(r => r.id === edge.id)
    if (rel) { setEditingRelationship(rel); setShowRelationship(true); setSelectedEdge(edge.id) }
  }
  const onNodeClick = (_, node) => { setSelectedNode(node.id); setSelectedEdge(null) }
  const onPaneClick = () => { setSelectedNode(null); setSelectedEdge(null) }

  const saveCharacter = form => {
    let chars
    if (editingCharacter) chars = project.characters.map(c => c.id === editingCharacter.id ? { ...c, ...form } : c)
    else chars = [...project.characters, { id: uid(), ...form, x: 100 + project.characters.length * 45, y: 100 + project.characters.length * 35 }]
    commit(chars, project.relationships)
    setShowCharacter(false); setEditingCharacter(null)
  }
  const deleteCharacter = id => {
    commit(project.characters.filter(c => c.id !== id), project.relationships.filter(r => r.source !== id && r.target !== id))
    setShowCharacter(false); setEditingCharacter(null)
  }
  const saveRelationship = form => {
    const rels = editingRelationship
      ? project.relationships.map(r => r.id === editingRelationship.id ? { ...r, ...form } : r)
      : [...project.relationships, { ...form, id: uid() }]
    commit(project.characters, rels)
    setShowRelationship(false); setEditingRelationship(null)
  }
  const deleteRelationship = id => {
    commit(project.characters, project.relationships.filter(r => r.id !== id))
    setShowRelationship(false); setEditingRelationship(null)
  }

  const autoArrange = () => {
    const laid = layoutNodes(getNodes(), getEdges())
    setNodes(laid)
    const chars = project.characters.map(c => {
      const n = laid.find(x => x.id === c.id)
      return n ? { ...c, x: n.position.x, y: n.position.y } : c
    })
    commit(chars, project.relationships)
    setTimeout(() => fitView({ padding: 0.2, duration: 400 }), 50)
  }

  const exportJSON = () => {
    syncPositions()
    const data = {
      ...project,
      characters: project.characters.map(c => {
        const n = getNodes().find(x => x.id === c.id)
        return n ? { ...c, x: n.position.x, y: n.position.y } : c
      })
    }
    downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `${safeName(project.name)}.json`)
    notify('JSON 파일을 저장했어요.')
  }
  const importJSON = async e => {
    const file = e.target.files?.[0]; if (!file) return
    try {
      const data = JSON.parse(await file.text())
      if (!Array.isArray(data.characters) || !Array.isArray(data.relationships)) throw new Error('형식 오류')
      const imported = {
        id: uid(), name: String(data.name || data.projectName || file.name.replace(/\.json$/i, '')),
        characters: data.characters.map(c => ({ ...c, id: String(c.id || uid()), x: Number(c.x) || 0, y: Number(c.y) || 0 })),
        relationships: data.relationships.map(r => ({
          ...r,
          id: String(r.id || uid()),
          direction: r.direction || 'mutual',
          sourceFeeling: r.sourceFeeling || '',
          targetFeeling: r.targetFeeling || '',
          color: r.color || defaultColor
        })),
        updatedAt: new Date().toISOString()
      }
      setProjects(old => [...old, imported]); setActiveId(imported.id)
      notify('JSON 프로젝트를 불러왔어요.')
    } catch { notify('JSON 형식이 올바르지 않거나 파일을 읽을 수 없어요.') }
    e.target.value = ''
  }
  const exportPNG = async () => {
    if (!canvasRef.current) return
    try {
      const dataUrl = await toPng(canvasRef.current, {
        pixelRatio: 3, backgroundColor: dark ? '#171923' : '#f5f6fa',
        filter: node => !node.classList?.contains('react-flow__minimap') && !node.classList?.contains('react-flow__controls')
      })
      const a = document.createElement('a'); a.download = `${safeName(project.name)}.png`; a.href = dataUrl; a.click()
      notify('고해상도 PNG를 저장했어요.')
    } catch (err) { console.error(err); notify('PNG 저장에 실패했어요. 이미지가 너무 크지 않은지 확인해 주세요.') }
  }
  const createProject = () => {
    const p = blankProject(`새 관계도 ${projects.length + 1}`)
    setProjects(old => [...old, p]); setActiveId(p.id); setShowProjects(false)
  }
  const renameProject = () => {
    const name = window.prompt('프로젝트 이름', project.name)
    if (name?.trim()) replaceProject({ name: name.trim() })
  }
  const deleteProject = () => {
    if (projects.length <= 1) { notify('최소 한 개의 프로젝트가 필요해요.'); return }
    if (!window.confirm(`"${project.name}" 프로젝트를 삭제할까요?`)) return
    const next = projects.filter(p => p.id !== activeId)
    setProjects(next); setActiveId(next[0].id)
  }

  const selectedCharacter = project.characters.find(c => c.id === selectedNode)
  const canConnect = project.characters.length >= 2

  return <div className="app-shell">
    <header className="topbar">
      <div className="brand"><div className="brand-icon"><Network size={19} /></div><div><b>RELATION MAP</b><small>캐릭터 관계도 제작기</small></div></div>
      <div className="project-name" onClick={() => setShowProjects(true)}><FolderOpen size={16} />{project.name}<ChevronDown size={14} /></div>
      <div className="toolbar">
        <button className="secondary-button" title="속마음 표시 토글" onClick={() => setShowSecrets(v => !v)}>
          {showSecrets ? <Eye size={16} /> : <EyeOff size={16} />} {showSecrets ? '속마음 숨기기' : '속마음 보기'}
        </button>
        <span className="tool-separator" />
        <button className="icon-button" title="실행 취소" onClick={undo} disabled={!history.length}><Undo2 size={17} /></button>
        <button className="icon-button" title="다시 실행" onClick={redo} disabled={!future.length}><Redo2 size={17} /></button>
        <span className="tool-separator" />
        <button className="icon-button" title="다크 모드 전환" onClick={() => setDark(v => !v)}>{dark ? <Sun size={17} /> : <Moon size={17} />}</button>
        <button className="secondary-button" onClick={exportJSON}><FileJson size={16} /> JSON</button>
        <button className="primary-button" onClick={exportPNG}><ImageIcon size={16} /> PNG 저장</button>
      </div>
    </header>

    <main className="workspace">
      <aside className="sidebar">
        <div className="panel-heading"><div><b>캐릭터</b><small>{project.characters.length}명 등록</small></div><button className="add-button" onClick={() => { setEditingCharacter(null); setShowCharacter(true) }}><Plus size={16} /></button></div>
        <div className="character-list">
          {project.characters.map(c => <div className={`character-row ${selectedNode === c.id ? 'active' : ''}`} key={c.id} onClick={() => { setSelectedNode(c.id); setSelectedEdge(null) }}>
            <div className="small-avatar">{c.image ? <img src={c.image} alt="" /> : <Users size={17} />}</div>
            <div className="character-row-copy"><b>{c.name}</b><small>{[c.age && `${c.age}세`, c.detail].filter(Boolean).join(' · ') || '정보 없음'}</small></div>
            <button className="tiny-button" title="수정" onClick={e => { e.stopPropagation(); setEditingCharacter(c); setShowCharacter(true) }}><Pencil size={14} /></button>
          </div>)}
          {!project.characters.length && <div className="empty-state">아직 캐릭터가 없어요.<br />+ 버튼으로 추가해 주세요.</div>}
        </div>
        <div className="sidebar-footer">
          <button className="wide-button" onClick={() => { setEditingCharacter(null); setShowCharacter(true) }}><Plus size={16} /> 캐릭터 추가</button>
          <button className="wide-button subtle" onClick={() => fileRef.current?.click()}><Upload size={16} /> JSON 불러오기</button>
          <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={importJSON} />
        </div>
        <div className="legend">
          <b>관계 유형</b>
          {RELATION_TYPES.map(([id, label, color]) => <div key={id}><i style={{ background: color }} />{label}</div>)}
        </div>
      </aside>

      <section className="canvas-section">
        <div className="canvas-topline">
          <div><b>관계도 캔버스</b><span>카드를 드래그하고 아래쪽 연결점을 끌어 관계를 만드세요. (점선+화살촉: 일방 관계)</span></div>
          <div className="canvas-actions">
            <button className="small-action" onClick={() => setShowNavigation(prev => !prev)}>{showNavigation ? '네비게이션 숨기기' : '네비게이션 보이기'}</button>
            <button className="small-action" onClick={autoArrange}><Wand2 size={14} /> 자동 배치</button>
            <button className="small-action" onClick={() => fitView({ padding: 0.2, duration: 350 })}>전체 보기</button>
          </div>
        </div>
        <div className="canvas" ref={canvasRef}>
          <ReactFlow
            nodes={nodes} edges={edges} nodeTypes={nodeTypes}
            nodeTypes={nodeTypes} edgeTypes={edgeTypes}
            onNodesChange={onNodesChange} onEdgesChange={onEdgesChange}
            onConnect={onConnect} onEdgeClick={onEdgeClick}
            onNodeClick={onNodeClick} onPaneClick={onPaneClick}
            onNodeDragStop={syncPositions}
            fitView fitViewOptions={{ padding: 0.2 }}
            connectionLineStyle={{ stroke: defaultColor, strokeWidth: 2 }}
            deleteKeyCode={null}
          >
            <Background color={dark ? '#353949' : '#dce0e9'} gap={22} size={1} />
            {showNavigation && (
              <>
                <Controls position="bottom-left" />
                <MiniMap
                  nodeColor={() => dark ? '#65718b' : '#9aa6bd'}
                  maskColor={dark ? 'rgba(10,12,20,.65)' : 'rgba(220,225,235,.65)'}
                />
              </>
            )}
          </ReactFlow>
        </div>
        <div className="canvas-footer"><span><i className="status-dot" /> 브라우저에 자동 저장</span><span>{project.relationships.length}개 관계 · {project.characters.length}명</span></div>
      </section>

      <aside className="inspector">
        <div className="panel-heading"><div><b>상세 정보</b><small>선택한 항목 편집</small></div></div>
        {selectedCharacter ? <div className="inspector-content">
          <div className="inspector-avatar">{selectedCharacter.image ? <img src={selectedCharacter.image} alt="" /> : <Users size={28} />}</div>
          <h3>{selectedCharacter.name}</h3><p>{selectedCharacter.detail || '상세 설명 없음'}</p>
          <button className="wide-button" onClick={() => { setEditingCharacter(selectedCharacter); setShowCharacter(true) }}><Pencil size={15} /> 캐릭터 정보 수정</button>
          <button className="wide-button subtle danger-text" onClick={() => deleteCharacter(selectedCharacter.id)}><Trash2 size={15} /> 캐릭터 삭제</button>
          <div className="hint-box">관계를 만들려면 카드 아래쪽의 연결점을 다른 캐릭터 카드로 드래그하세요.</div>
        </div> : <div className="inspector-content">
          <div className="inspector-placeholder"><Link2 size={25} /><b>관계 또는 캐릭터 선택</b><span>관계선을 클릭하면 관계 방향과 속마음을 수정할 수 있어요.</span></div>
          {selectedEdge && <button className="wide-button" onClick={() => { const r = project.relationships.find(x => x.id === selectedEdge); if (r) { setEditingRelationship(r); setShowRelationship(true) } }}>관계 편집</button>}
        </div>}
        <div className="inspector-bottom">
          <b>관계 추가</b>
          <p>두 캐릭터를 캔버스에 추가한 뒤 연결하거나 직접 관계를 등록할 수 있어요.</p>
          <button className="wide-button" disabled={!canConnect} onClick={() => { setEditingRelationship(null); setShowRelationship(true) }}><Plus size={16} /> 관계 직접 추가</button>
        </div>
      </aside>
    </main>

    {showCharacter && <CharacterModal character={editingCharacter} onClose={() => setShowCharacter(false)} onSave={saveCharacter} />}
    {showRelationship && <RelationshipModal relationship={editingRelationship} characters={project.characters} onClose={() => setShowRelationship(false)} onSave={saveRelationship} onDelete={deleteRelationship} />}
    {showProjects && <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && setShowProjects(false)}><div className="modal project-modal">
      <div className="modal-title"><div><h2>프로젝트 관리</h2><p>여러 관계도를 각각 저장하고 전환할 수 있어요.</p></div><button className="icon-button" onClick={() => setShowProjects(false)}><X /></button></div>
      <div className="project-list">{projects.map(p => <div className={`project-item ${p.id === activeId ? 'active' : ''}`} key={p.id}><button onClick={() => { setActiveId(p.id); setShowProjects(false) }}><b>{p.name}</b><small>{p.characters.length}명 · {p.relationships.length}개 관계</small></button>{p.id === activeId && <span>현재 프로젝트</span>}</div>)}</div>
      <div className="modal-actions"><button className="secondary-button" onClick={renameProject}><Pencil size={15} /> 이름 변경</button><button className="secondary-button danger-text" onClick={deleteProject}><Trash2 size={15} /> 삭제</button><button className="primary-button" onClick={createProject}><Plus size={15} /> 새 프로젝트</button></div>
    </div></div>}
    {toast && <div className="toast">{toast}</div>}
  </div>
}

function CharacterModal({ character, onClose, onSave }) {
  const [form, setForm] = useState({
    name: character?.name || '',
    age: character?.age || '',
    detail: character?.detail || '',
    image: character?.image || '',
    themeColor: character?.themeColor || '#4d9bd6',
  })
  const [error, setError] = useState('')
  const imageInput = useRef(null)

  // 크롭용 원본 이미지와 확대/이동 상태
  const [rawImage, setRawImage] = useState(null)
  const [zoom, setZoom] = useState(1)
  const [offsetX, setOffsetX] = useState(0) // -100 ~ 100
  const [offsetY, setOffsetY] = useState(0) // -100 ~ 100
  const previewCanvasRef = useRef(null)

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  // 크롭 상태가 바뀔 때마다 캔버스에 다시 그리기
  useEffect(() => {
    if (!rawImage || !previewCanvasRef.current) return
    const canvas = previewCanvasRef.current
    const size = 240
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')
    ctx.clearRect(0, 0, size, size)

    const baseScale = Math.max(size / rawImage.width, size / rawImage.height)
    const scale = baseScale * zoom
    const w = rawImage.width * scale
    const h = rawImage.height * scale

    const maxShiftX = Math.max(0, (w - size) / 2)
    const maxShiftY = Math.max(0, (h - size) / 2)
    const dx = (size - w) / 2 + (offsetX / 100) * maxShiftX
    const dy = (size - h) / 2 + (offsetY / 100) * maxShiftY

    ctx.drawImage(rawImage, dx, dy, w, h)
  }, [rawImage, zoom, offsetX, offsetY])

  const readImage = e => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) { setError('이미지 파일만 업로드할 수 있어요.'); return }
    if (file.size > 8 * 1024 * 1024) { setError('이미지는 8MB 이하로 업로드해 주세요.'); return }
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        setRawImage(img)
        setZoom(1)
        setOffsetX(0)
        setOffsetY(0)
        setError('')
      }
      img.src = reader.result
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  const applyCrop = () => {
    if (!previewCanvasRef.current) return
    set('image', previewCanvasRef.current.toDataURL('image/jpeg', 0.88))
    setRawImage(null)
  }

  const removeImage = () => {
    set('image', '')
    setRawImage(null)
  }

  const handleSubmit = e => {
    e.preventDefault()
    if (!form.name.trim()) { setError('캐릭터 이름을 입력해 주세요.'); return }
    // 크롭 적용 버튼을 안 누르고 저장해도 현재 크롭 상태로 자동 반영
    let finalImage = form.image
    if (rawImage && previewCanvasRef.current) {
      finalImage = previewCanvasRef.current.toDataURL('image/jpeg', 0.88)
    }
    onSave({ ...form, image: finalImage })
  }

  return (
    <div className="modal-backdrop">
      <form className="modal" onSubmit={handleSubmit}>
        <div className="modal-title">
          <div>
            <h2>{character ? '캐릭터 수정' : '캐릭터 추가'}</h2>
            <p>두상 이미지 크롭, 삭제, 카드 테마 색상을 설정하세요.</p>
          </div>
          <button type="button" className="icon-button" onClick={onClose}><X /></button>
        </div>

        <div className="image-upload-row">
          <div className="upload-preview">
            {rawImage ? (
              <canvas ref={previewCanvasRef} style={{ width: '100%', height: '100%', display: 'block', borderRadius: 'inherit' }} />
            ) : form.image ? (
              <img src={form.image} alt="" />
            ) : (
              <ImageIcon size={27} />
            )}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button type="button" className="secondary-button" onClick={() => imageInput.current?.click()}>
                {form.image || rawImage ? '이미지 변경' : '이미지 선택'}
              </button>
              {(form.image || rawImage) && (
                <button type="button" className="secondary-button danger-text" onClick={removeImage}>
                  <Trash2 size={14} /> 이미지 삭제
                </button>
              )}
            </div>
            <small>최대 8MB · 선택 후 아래 슬라이더로 위치/확대 조정</small>
            <input ref={imageInput} type="file" accept="image/*" hidden onChange={readImage} />
          </div>
        </div>

        {rawImage && (
          <div style={{ display: 'grid', gap: 6, padding: '10px 12px', borderRadius: 8, border: '1px solid var(--border, #3a3f51)' }}>
            <label style={{ fontSize: 12 }}>확대 ({zoom.toFixed(1)}x)
              <input type="range" min="1" max="3" step="0.05" value={zoom} onChange={e => setZoom(Number(e.target.value))} />
            </label>
            <label style={{ fontSize: 12 }}>좌우 이동
              <input type="range" min="-100" max="100" step="1" value={offsetX} onChange={e => setOffsetX(Number(e.target.value))} />
            </label>
            <label style={{ fontSize: 12 }}>상하 이동
              <input type="range" min="-100" max="100" step="1" value={offsetY} onChange={e => setOffsetY(Number(e.target.value))} />
            </label>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
              <button type="button" className="secondary-button" onClick={() => setRawImage(null)}>취소</button>
              <button type="button" className="primary-button" onClick={applyCrop}>이대로 크롭 적용</button>
            </div>
          </div>
        )}

        <label>이름 *<input value={form.name} onChange={e => set('name', e.target.value)} placeholder="캐릭터 이름" autoFocus /></label>
        <div className="form-grid">
          <label>나이<input value={form.age} onChange={e => set('age', e.target.value)} placeholder="예: 24" /></label>
          <label>직업 / 특징<input value={form.detail} onChange={e => set('detail', e.target.value)} placeholder="예: 기사, 차분함" /></label>
        </div>
        <label>캐릭터 카드 테마 색상
          <div className="color-input">
            <input type="color" value={form.themeColor} onChange={e => set('themeColor', e.target.value)} />
            <input value={form.themeColor} onChange={e => set('themeColor', e.target.value)} pattern="^#[0-9A-Fa-f]{6}$" />
          </div>
        </label>

        {error && <p className="form-error">{error}</p>}
        <div className="modal-actions">
          <button type="button" className="secondary-button" onClick={onClose}>취소</button>
          <button className="primary-button" type="submit"><Save size={15} /> 저장</button>
        </div>
      </form>
    </div>
  )
}

function RelationshipModal({ relationship, characters, onClose, onSave, onDelete }) {
  const [form, setForm] = useState({
    source: relationship?.source || characters[0]?.id || '',
    target: relationship?.target || characters[1]?.id || '',
    direction: relationship?.direction || 'mutual',
    type: relationship?.type || 'friend',
    description: relationship?.description || '',
    sourceCalls: relationship?.sourceCalls || '',
    targetCalls: relationship?.targetCalls || '',
    sourceFeeling: relationship?.sourceFeeling || '',
    targetFeeling: relationship?.targetFeeling || '',
    color: relationship?.color || defaultColor
  })
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))
  const [error, setError] = useState('')
  const sourceName = characters.find(c => c.id === form.source)?.name || 'A'
  const targetName = characters.find(c => c.id === form.target)?.name || 'B'
  const isOneWay = form.direction === 'one-way'

  return <div className="modal-backdrop"><form className="modal" onSubmit={e => { e.preventDefault(); if (!form.source || !form.target || form.source === form.target) { setError('서로 다른 두 캐릭터를 선택해 주세요.'); return } onSave(form) }}>
    <div className="modal-title"><div><h2>{relationship ? '관계 수정' : '관계 추가'}</h2><p>관계 방향, 공개 관계, 각자의 속마음을 설정하세요.</p></div><button type="button" className="icon-button" onClick={onClose}><X /></button></div>
    <div className="form-grid">
      <label>캐릭터 A (출발)<select value={form.source} onChange={e => set('source', e.target.value)}>{characters.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label>캐릭터 B (대상)<select value={form.target} onChange={e => set('target', e.target.value)}>{characters.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
    </div>
    <div className="form-grid">
      <label>관계 방향
        <select value={form.direction} onChange={e => set('direction', e.target.value)}>
          <option value="mutual">쌍방 관계</option>
          <option value="one-way">일방 관계</option>
        </select>
      </label>
      <label>관계 유형
        <select value={form.type} onChange={e => { set('type', e.target.value); set('color', RELATION_TYPES.find(t => t[0] === e.target.value)?.[2] || defaultColor) }}>
          {RELATION_TYPES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
    </div>
    <label>공개 관계 설명<input value={form.description} onChange={e => set('description', e.target.value)} placeholder="예: 오랜 친구 / 팬과 아이돌" /></label>
    <div className="form-grid">
      <label>{sourceName} → {targetName} 호칭<input value={form.sourceCalls} onChange={e => set('sourceCalls', e.target.value)} placeholder="예: 선배" /></label>
      {!isOneWay && (
        <label>{targetName} → {sourceName} 호칭<input value={form.targetCalls} onChange={e => set('targetCalls', e.target.value)} placeholder="예: 너" /></label>
      )}
    </div>
    <div className="form-grid">
      <label>{sourceName} → {targetName} 속마음<input value={form.sourceFeeling} onChange={e => set('sourceFeeling', e.target.value)} placeholder="예: 사실 혐오함, 몰래 동경" /></label>
      {!isOneWay && (
        <label>{targetName} → {sourceName} 속마음<input value={form.targetFeeling} onChange={e => set('targetFeeling', e.target.value)} placeholder="예: 진심으로 신뢰함" /></label>
      )}
    </div>
    {isOneWay && <small style={{ opacity: 0.75 }}>일방 관계에서는 {sourceName} 쪽의 호칭과 감정만 표시됩니다.</small>}
    <label>관계선 색상<div className="color-input"><input type="color" value={form.color} onChange={e => set('color', e.target.value)} /><input value={form.color} onChange={e => set('color', e.target.value)} pattern="^#[0-9A-Fa-f]{6}$" /></div></label>
    {error && <p className="form-error">{error}</p>}
    <div className="modal-actions">{relationship && <button type="button" className="secondary-button danger-text" onClick={() => onDelete(relationship.id)}><Trash2 size={15} /> 삭제</button>}<span className="spacer" /><button type="button" className="secondary-button" onClick={onClose}>취소</button><button className="primary-button" type="submit"><Save size={15} /> 저장</button></div>
  </form></div>
}

function safeName(name) { return (name || 'relationship-map').replace(/[\\/:*?"<>|]/g, '_') }
function downloadBlob(blob, name) { const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url) }

export default function App() { return <ReactFlowProvider><AppInner /></ReactFlowProvider> }
