/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useRef } from 'react';
import {
  UnitSystem,
  DuctSection,
  PipeSection,
  ProjectSettings,
  ReportApprovalBlock,
  ReportOutputOptions,
  HvacSystemRecord,
  HvacSystemKind,
  NetworkNode,
  NetworkLink,
  EquipmentRecord,
} from '../types/hvac';
import {
  generateBoqItems,
  exportBoqToCsv,
  exportSchedulesToCsv,
  exportReportToPdf,
  DEFAULT_APPROVAL_BLOCK,
  DEFAULT_REPORT_OPTIONS,
} from '../utils/exportBoq';
import { TechnicalReportPanel } from './TechnicalReportPanel';
import { Units } from '../utils/fluidMechanics';
import {
  FileDown,
  FileSpreadsheet,
  Printer,
  Upload,
  CheckCircle2,
  Sliders,
  Building,
  UserCheck,
  Eye,
  Trash2,
  Image as ImageIcon,
  Check,
  RotateCcw,
  Tag,
} from 'lucide-react';

interface BoqReportTabProps {
  language?: 'en' | 'pt-BR';
  unitSystem: UnitSystem;
  ductSections: DuctSection[];
  pipeSections: PipeSection[];
  settings: ProjectSettings;
  onUpdateSettings: (settings: ProjectSettings) => void;
}

export const BoqReportTab: React.FC<BoqReportTabProps> = ({ language = 'en',
  ductSections,
  pipeSections,
  settings,
  onUpdateSettings,
}) => {
  const tr = (en: string, pt: string) => language === 'pt-BR' ? pt : en;
  const systems = settings.hvacSystems ?? [];
  const systemKinds: [HvacSystemKind,string][] = [
    ['supply',tr('Supply air','Insuflamento')],['return',tr('Return air','Retorno')],['exhaust',tr('Exhaust','Exaustão')],['fresh_air',tr('Fresh air','Renovação de ar')],['chilled_water_supply',tr('Chilled Water - Supply','Água gelada - Avanço')],['chilled_water_return',tr('Chilled Water - Return','Água gelada - Retorno')],['hot_water',tr('Hot water','Água quente')],['other',tr('Other','Outro')]
  ];
  const [newSystemTag,setNewSystemTag] = useState('');
  const [newSystemName,setNewSystemName] = useState('');
  const [newSystemKind,setNewSystemKind] = useState<HvacSystemKind>('supply');
  const [newEquipmentTag,setNewEquipmentTag] = useState('');
  const [newFloor,setNewFloor] = useState('');
  const [systemFilter,setSystemFilter] = useState('');
  const isCompatible = (kind:HvacSystemKind, medium:'air'|'water') => kind==='other' || (medium==='water' ? ['chilled_water','chilled_water_supply','chilled_water_return','hot_water'].includes(kind) : !['chilled_water','chilled_water_supply','chilled_water_return','hot_water'].includes(kind));
  const addSystem = () => {
    const tag=newSystemTag.trim();
    if(!tag || !newSystemName.trim() || systems.some(s=>s.tag.toLowerCase()===tag.toLowerCase()))return;
    const item:HvacSystemRecord={id:crypto.randomUUID(),tag,name:newSystemName.trim(),kind:newSystemKind,equipmentTag:newEquipmentTag.trim(),floor:newFloor.trim()};
    onUpdateSettings({...settings,hvacSystems:[...systems,item]});
    setNewSystemTag('');setNewSystemName('');setNewEquipmentTag('');setNewFloor('');
  };
  const updateSystem = (id:string, patch:Partial<HvacSystemRecord>) => onUpdateSettings({...settings,hvacSystems:systems.map(s=>s.id===id?{...s,...patch}:s)});
  const assignSystem = (medium:'air'|'water',id:string,value:string) => {
    const key=medium==='air'?'ductSystemAssignments':'pipeSystemAssignments';
    const next={...settings[key]};
    if(value)next[id]=value;else delete next[id];
    const linkKey=medium==='air'?'ductNetworkLinks':'pipeNetworkLinks';
    const links={...settings[linkKey]};
    if(settings[key]?.[id]!==value)delete links[id];
    onUpdateSettings({...settings,[key]:next,[linkKey]:links});
  };
  const equipmentRegister=settings.equipmentRegister??[];
  const equipmentTypes = {
    air:[['ahu','Air Handling Unit (AHU)','Unidade de tratamento de ar (UTA)'],['doas','Dedicated Outdoor Air System (DOAS)','Unidade de tratamento de ar externo'],['fcu','Fan Coil Unit','Fan coil'],['ducted','Ducted Indoor Unit','Evaporadora dutada'],['centrifugal','Centrifugal Fan','Ventilador centrífugo'],['axial','Axial Fan','Ventilador axial'],['exhaust','Exhaust Fan','Exaustor'],['fresh','Fresh Air Fan','Ventilador de renovação'],['recovery','Heat Recovery Unit','Recuperador de calor'],['box','Ventilation Box','Caixa de ventilação'],['rtu','Rooftop Unit','Rooftop'],['ffu','Fan Filter Unit','FFU'],['vav','Variable Air Volume Unit','VAV'],['cav','Constant Air Volume Unit','CAV'],['other','Other','Outro']],
    water:[['chiller','Chiller','Chiller'],['chwp','Chilled Water Pump','Bomba de água gelada'],['hwp','Hot Water Pump','Bomba de água quente'],['tower','Cooling Tower','Torre de resfriamento'],['hx','Heat Exchanger','Trocador de calor'],['buffer','Buffer Tank','Reservatório de inércia'],['expansion','Expansion Tank','Vaso de expansão'],['header','Hydraulic Header','Coletor hidráulico'],['boiler','Boiler','Caldeira'],['other','Other','Outro']]
  };
  const [eqMedium,setEqMedium]=useState<EquipmentRecord['medium']>('air');
  const [eqType,setEqType]=useState('ahu');
  const [eqTag,setEqTag]=useState('');
  const [eqManufacturer,setEqManufacturer]=useState('');
  const [eqModel,setEqModel]=useState('');
  const [eqNodeId,setEqNodeId]=useState('');
  const saveEquipment=(id:string,patch:Partial<EquipmentRecord>)=>onUpdateSettings({...settings,equipmentRegister:equipmentRegister.map(e=>e.id===id?{...e,...patch}:e)});
  const [topologySystem,setTopologySystem] = useState('');
  const [nodeTag,setNodeTag] = useState('');
  const [nodeKind,setNodeKind] = useState<NetworkNode['kind']>('junction');
  const activeSystem=systems.find(s=>s.id===topologySystem);
  const nodes=(settings.networkNodes??[]).filter(n=>n.systemId===topologySystem);
  const nodeKinds: [NetworkNode['kind'],string][] = [['equipment',tr('Equipment','Equipamento')],['junction',tr('Junction','Derivação / junção')],['terminal',tr('Terminal','Terminal')],['boundary',tr('System boundary','Limite do sistema')]];
  const topologySections=[
    ...ductSections.filter(s=>settings.ductSystemAssignments?.[s.id]===topologySystem).map(s=>({id:s.id,name:s.name,medium:'air' as const,flow:s.airflowM3h,link:settings.ductNetworkLinks?.[s.id]})),
    ...pipeSections.filter(s=>settings.pipeSystemAssignments?.[s.id]===topologySystem).map(s=>({id:s.id,name:s.name,medium:'water' as const,flow:s.flowRateM3h,link:settings.pipeNetworkLinks?.[s.id]}))
  ];
  const validLink=(link:NetworkLink|undefined)=>!!link&&link.fromNodeId!==link.toNodeId&&nodes.some(n=>n.id===link.fromNodeId)&&nodes.some(n=>n.id===link.toNodeId);
  const setLink=(medium:'air'|'water',id:string,field:keyof NetworkLink,value:string)=>{
    const key=medium==='air'?'ductNetworkLinks':'pipeNetworkLinks';
    const next={...settings[key]};
    const current=next[id]??{fromNodeId:'',toNodeId:''};
    const link={...current,[field]:value};
    if(link.fromNodeId&&link.fromNodeId===link.toNodeId)return;
    next[id]=link;
    onUpdateSettings({...settings,[key]:next});
  };
  const [graphZoom,setGraphZoom]=useState(100);
  const [graphSection,setGraphSection]=useState('');
  const [quickNode,setQuickNode]=useState<{medium:'air'|'water';id:string;field:keyof NetworkLink}|null>(null);
  const [quickTag,setQuickTag]=useState('');
  const [quickKind,setQuickKind]=useState<NetworkNode['kind']>('junction');
  const sectionTag=(medium:'air'|'water',id:string)=>settings.networkSectionTags?.[medium+':'+id]??(medium==='air'?'D-':'P-')+String((medium==='air'?ductSections:pipeSections).findIndex(s=>s.id===id)+1).padStart(3,'0');
  const graphColor=({supply:'#B2FFD7',return:'#F5B8F8',exhaust:'#FDC4AF',fresh_air:'#E4D3DB',chilled_water_supply:'#0891b2',chilled_water_return:'#0d9488',hot_water:'#ea580c'} as Record<string,string>)[activeSystem?.kind??'']??'#64748b';
  const graphEdges=topologySections.filter(s=>validLink(s.link));
  const graphDepth=new Map(nodes.map(n=>[n.id,0]));
  const graphDegrees=new Map(nodes.map(n=>[n.id,graphEdges.filter(e=>e.link!.toNodeId===n.id).length]));
  const graphQueue=nodes.filter(n=>graphDegrees.get(n.id)===0).map(n=>n.id);
  for(let i=0;i<graphQueue.length;i++){const id=graphQueue[i];for(const e of graphEdges.filter(e=>e.link!.fromNodeId===id)){const to=e.link!.toNodeId;graphDepth.set(to,Math.max(graphDepth.get(to)??0,(graphDepth.get(id)??0)+1));const d=graphDegrees.get(to)!-1;graphDegrees.set(to,d);if(d===0)graphQueue.push(to);}}
  const graphCycle=graphQueue.length!==nodes.length;
  const graphColumns=new Map<number,NetworkNode[]>();
  for(const n of nodes){const d=graphCycle?0:graphDepth.get(n.id)??0;graphColumns.set(d,[...(graphColumns.get(d)??[]),n]);}
  const graphWidth=Math.max(640,(Math.max(0,...graphColumns.keys())+1)*260);
  const graphHeight=Math.max(180,Math.max(0,...Array.from(graphColumns.values()).map(a=>a.length))*100+40);
  const graphPositions=new Map<string,{x:number;y:number}>();
  for(const [d,ns] of graphColumns)ns.forEach((n,i)=>graphPositions.set(n.id,{x:80+d*260,y:graphHeight/2+(i-(ns.length-1)/2)*100}));
  const createQuickNode=()=>{
    if(!quickNode||!quickTag.trim()||nodes.some(n=>n.tag.toLowerCase()===quickTag.trim().toLowerCase()))return;
    const id=crypto.randomUUID(),key=quickNode.medium==='air'?'ductNetworkLinks':'pipeNetworkLinks';
    const links={...settings[key]},link=links[quickNode.id]??{fromNodeId:'',toNodeId:''};
    links[quickNode.id]={...link,[quickNode.field]:id};
    onUpdateSettings({...settings,networkNodes:[...(settings.networkNodes??[]),{id,systemId:topologySystem,tag:quickTag.trim(),kind:quickKind}],[key]:links});
    setQuickNode(null);setQuickTag('');
  };
  const [criticalSystem,setCriticalSystem]=useState('');
  const [flowTolerance,setFlowTolerance]=useState(2);
  const calculateCriticalResult=(criticalSystem:string)=>{
    const ns=(settings.networkNodes??[]).filter(n=>n.systemId===criticalSystem);
    const edges=[
      ...ductSections.filter(s=>settings.ductSystemAssignments?.[s.id]===criticalSystem).map(s=>({id:'air:'+s.id,name:s.name,medium:'air',flow:s.airflowM3h,loss:s.totalPressureDropPa,link:settings.ductNetworkLinks?.[s.id]})),
      ...pipeSections.filter(s=>settings.pipeSystemAssignments?.[s.id]===criticalSystem).map(s=>({id:'water:'+s.id,name:s.name,medium:'water',flow:s.flowRateM3h,loss:s.totalHeadLossM,link:settings.pipeNetworkLinks?.[s.id]}))
    ];
    const errors:string[]=[];
    const result={errors,edges,paths:[] as {start:string;end:string;loss:number;sections:string[];flow:number}[],balances:[] as {tag:string;incoming:number;outgoing:number;deviation:number}[],medium:edges[0]?.medium??'air'};
    if(!criticalSystem)return result;
    if(!edges.length){errors.push('empty');return result;}
    if(edges.some(e=>e.medium!==result.medium)){errors.push('mixed');return result;}
    const ids=new Set(ns.map(n=>n.id));
    if(edges.some(e=>!e.link||!ids.has(e.link.fromNodeId)||!ids.has(e.link.toNodeId)||e.link.fromNodeId===e.link.toNodeId||!Number.isFinite(e.loss)||e.loss<0||!Number.isFinite(e.flow)||e.flow<=0)){errors.push('invalid');return result;}
    const used=ns.filter(n=>edges.some(e=>e.link!.fromNodeId===n.id||e.link!.toNodeId===n.id));
    if(used.length!==ns.length)errors.push('unused');
    const incoming=(id:string)=>edges.filter(e=>e.link!.toNodeId===id);
    const outgoing=(id:string)=>edges.filter(e=>e.link!.fromNodeId===id);
    const roots=used.filter(n=>!incoming(n.id).length);
    const ends=used.filter(n=>!outgoing(n.id).length);
    const degrees=new Map(used.map(n=>[n.id,incoming(n.id).length]));
    const queue=roots.map(n=>n.id),order:string[]=[];
    for(let i=0;i<queue.length;i++){const id=queue[i];order.push(id);for(const e of outgoing(id)){const to=e.link!.toNodeId;const d=degrees.get(to)!-1;degrees.set(to,d);if(d===0)queue.push(to);}}
    if(order.length!==used.length){errors.push('cycle');return result;}
    const visited=new Set<string>();const walk=[used[0].id];for(let i=0;i<walk.length;i++){const id=walk[i];if(visited.has(id))continue;visited.add(id);for(const e of [...incoming(id),...outgoing(id)]){const other=e.link!.fromNodeId===id?e.link!.toNodeId:e.link!.fromNodeId;if(!visited.has(other))walk.push(other);}}
    if(visited.size!==used.length)errors.push('disconnected');
    if(roots.length!==1&&ends.length!==1)errors.push('multiple');
    if([...roots,...ends].some(n=>n.kind==='junction'))errors.push('boundary');
    for(const n of used){const ins=incoming(n.id),outs=outgoing(n.id);if(!ins.length||!outs.length)continue;const a=ins.reduce((s,e)=>s+e.flow,0),b=outs.reduce((s,e)=>s+e.flow,0);const deviation=100*Math.abs(a-b)/Math.max(a,b);result.balances.push({tag:n.tag,incoming:a,outgoing:b,deviation});if(deviation>flowTolerance&&!errors.includes('balance'))errors.push('balance');}
    if(errors.length)return result;
    for(const root of roots){
      const best=new Map<string,{loss:number;sections:string[];flow:number}>();
      best.set(root.id,{loss:0,sections:[],flow:0});
      for(const id of order){const prev=best.get(id);if(!prev)continue;for(const e of outgoing(id)){const to=e.link!.toNodeId,loss=prev.loss+e.loss;if(!best.has(to)||loss>best.get(to)!.loss)best.set(to,{loss,sections:[...prev.sections,e.name],flow:e.flow});}}
      for(const end of ends){const p=best.get(end.id);if(p)result.paths.push({start:root.tag,end:end.tag,...p,flow:roots.length>1?outgoing(root.id).reduce((s,e)=>s+e.flow,0):p.flow});}
    }
    result.paths.sort((a,b)=>b.loss-a.loss);
    return result;
  };
  const criticalResult=useMemo(()=>calculateCriticalResult(criticalSystem),[criticalSystem,flowTolerance,settings,ductSections,pipeSections]);
  const [reportTab, setReportTab] = useState('project');
  const reportTabs = [
    ['project',tr('Project','Projeto')],
    ['systems',tr('HVAC Systems','Sistemas HVAC')],
    ['topology',tr('Network Topology','Topologia da rede')],
    ['calculations',tr('Calculation Report','Memorial de cálculo')],
    ['equipment',tr('Equipment','Equipamentos')],
    ['fabrication',tr('TDC Fabrication','Fabricação TDC')],
    ['quantities',tr('Quantity Takeoff','Quantitativos')],
    ['budget',tr('Cost Estimate','Orçamento')],
    ['report',tr('Report','Relatório')]
  ];
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [showCostSettingsModal, setShowCostSettingsModal] = useState(false);
  const [showReportConfigModal, setShowReportConfigModal] = useState(false);
  const [logoUploadError, setLogoUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Ensure approval and reportOptions exist
  const approval: ReportApprovalBlock = settings.approval || DEFAULT_APPROVAL_BLOCK;
  const reportOptions: ReportOutputOptions = settings.reportOptions || DEFAULT_REPORT_OPTIONS;

  // Generate consolidated BOQ
  const boqItems = useMemo(() => {
    return generateBoqItems(ductSections, pipeSections, settings);
  }, [ductSections, pipeSections, settings]);

  // Filtered BOQ items
  const filteredItems = useMemo(() => {
    return boqItems.filter((item) => {
      const matchesCat = selectedCategory === 'All' || item.category === selectedCategory;
      const matchesSearch =
        item.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.specification.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.itemCode.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCat && matchesSearch;
    });
  }, [boqItems, selectedCategory, searchQuery]);

  // Totals
  const totalCost = boqItems.reduce((acc, i) => acc + i.totalCost, 0);
  const totalDuctWeightKg = ductSections.reduce((acc, s) => acc + s.sheetWeightKg, 0);
  const totalPipeLengthM = pipeSections.reduce((acc, s) => acc + s.lengthM, 0);
  const totalDuctLengthM = ductSections.reduce((acc, s) => acc + s.lengthM, 0);
  const totalDuctStaticPa = ductSections.reduce((acc, s) => acc + s.totalPressureDropPa, 0);
  const totalPipeHeadM = pipeSections.reduce((acc, s) => acc + s.totalHeadLossM, 0);

  const categories = [
    'All',
    'Ductwork',
    'Duct Fittings',
    'Piping',
    'Pipe Fittings & Valves',
    'Insulation & Accessories',
  ];

  // Section toggle handler
  const handleToggleOption = (key: keyof ReportOutputOptions) => {
    const updatedOptions: ReportOutputOptions = {
      ...reportOptions,
      [key]: !reportOptions[key],
    };
    onUpdateSettings({
      ...settings,
      reportOptions: updatedOptions,
    });
  };

  // Signatory update handler
  const handleUpdateSignatory = (
    role: 'preparedBy' | 'checkedBy' | 'approvedBy',
    field: string,
    value: string
  ) => {
    const updatedApproval: ReportApprovalBlock = {
      ...approval,
      [role]: {
        ...approval[role],
        [field]: value,
      },
    };
    // Also sync designerName if preparedBy.name changed
    const newDesigner = role === 'preparedBy' && field === 'name' ? value : settings.designerName;
    onUpdateSettings({
      ...settings,
      designerName: newDesigner,
      approval: updatedApproval,
    });
  };

  // Company Logo Upload Handler (resizes & cleans to standard base64 PNG)
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setLogoUploadError('Please select a valid image file (PNG, JPG, SVG, WebP).');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setLogoUploadError('Logo file size must be under 5MB.');
      return;
    }

    setLogoUploadError(null);
    const reader = new FileReader();
    reader.onload = (loadEvent) => {
      const img = new Image();
      img.onload = () => {
        // Draw to standard canvas for maximum PDF / print rendering fidelity
        const canvas = document.createElement('canvas');
        const maxDim = 600;
        let w = img.width;
        let h = img.height;

        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }

        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/png');
          onUpdateSettings({
            ...settings,
            companyLogo: dataUrl,
          });
        }
      };
      img.src = loadEvent.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveLogo = () => {
    onUpdateSettings({
      ...settings,
      companyLogo: undefined,
    });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleExportPdf = () => {
    exportReportToPdf(ductSections, pipeSections, settings, boqItems);
  };

  const handleExportBoqCsv = () => {
    exportBoqToCsv(boqItems, settings.projectName, reportOptions.includeBoqPricing !== false);
  };

  const handleExportSchedulesCsv = () => {
    exportSchedulesToCsv(ductSections, pipeSections, settings.projectName);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Hidden file input for logo upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        onChange={handleLogoUpload}
        className="hidden"
      />

      <div className="print:hidden space-y-4">
        <header className="bg-slate-900 text-white rounded-xl p-5">
          <p className="text-xs text-slate-300">HVAC &amp; Hydronic Engineering</p>
          <h1 className="text-xl font-bold">EndyFlowCalc</h1>
          <p className="text-sm">{tr('Calculation Report & Quantity Takeoff','Memorial de cálculo e quantitativos')}</p>
        </header>
        <nav aria-label={tr('Report sections','Seções do relatório')} className="flex flex-wrap gap-2">
          {reportTabs.map(([id,label])=><button key={id} type="button" aria-pressed={reportTab===id} onClick={()=>setReportTab(id)} className={`px-3 py-2 text-xs font-semibold rounded border ${reportTab===id?'bg-blue-600 text-white border-blue-600':'bg-white text-slate-700 border-slate-200'}`}>{label}</button>)}
        </nav>
        {reportTab==='project' ? <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h2 className="font-bold text-slate-900">{tr('Project Identification','Identificação do projeto')}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {([
              ['projectName',tr('Project name','Nome do projeto')],
              ['clientName',tr('Client / Owner','Cliente / contratante')],
              ['projectNumber',tr('Project number','Código do projeto')],
              ['revision',tr('Revision','Revisão')],
              ['location',tr('Project location','Local da obra')],
              ['designerName',tr('Lead designer','Projetista responsável')],
              ['technicalResponsible',tr('Responsible professional','Responsável técnico')],
              ['professionalRegistration',tr('Professional registration (CREA / CFT)','Registro profissional (CREA / CFT)')]
            ] as const).map(([key,label])=><label key={key} className="text-xs font-medium text-slate-700">{label}<input className="block w-full border border-slate-300 rounded p-2 mt-1" value={settings[key]??''} onChange={e=>onUpdateSettings({...settings,[key]:e.target.value})}/></label>)}
          </div>
          <label className="block text-xs font-medium text-slate-700">{tr('Project scope and description','Descrição e escopo do projeto')}<textarea rows={4} className="block w-full border border-slate-300 rounded p-2 mt-1" value={settings.projectScope??''} onChange={e=>onUpdateSettings({...settings,projectScope:e.target.value})}/></label>
          <div className="flex items-center gap-3 flex-wrap">
            {settings.companyLogo && <img src={settings.companyLogo} alt={tr('Company logo','Logotipo da empresa')} className="max-h-20 max-w-40 object-contain"/>}
            <button type="button" className="border rounded px-3 py-2 text-xs" onClick={()=>fileInputRef.current?.click()}>{tr('Upload company logo','Inserir logotipo da empresa')}</button>
            {settings.companyLogo && <button type="button" className="border rounded px-3 py-2 text-xs" onClick={handleRemoveLogo}>{tr('Remove logo','Remover logotipo')}</button>}
            {logoUploadError && <span className="text-xs text-red-700">{logoUploadError}</span>}
          </div>
        </section> : reportTab==='systems' ? <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <h2 className="font-bold text-slate-900">{tr('HVAC System Register','Cadastro de sistemas HVAC')}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
            <label>TAG<input className="block w-full border rounded p-2" value={newSystemTag} onChange={e=>setNewSystemTag(e.target.value)} placeholder="INS-01"/></label>
            <label>{tr('System name','Nome do sistema')}<input className="block w-full border rounded p-2" value={newSystemName} onChange={e=>setNewSystemName(e.target.value)}/></label>
            <label>{tr('System type','Tipo de sistema')}<select className="block w-full border rounded p-2" value={newSystemKind} onChange={e=>setNewSystemKind(e.target.value as HvacSystemKind)}>{systemKinds.map(([k,n])=><option key={k} value={k}>{n}</option>)}</select></label>
            <label>{tr('Equipment TAG','TAG do equipamento')}<input className="block w-full border rounded p-2" value={newEquipmentTag} onChange={e=>setNewEquipmentTag(e.target.value)}/></label>
            <label>{tr('Floor / zone','Pavimento / zona')}<input className="block w-full border rounded p-2" value={newFloor} onChange={e=>setNewFloor(e.target.value)}/></label>
          </div>
          <button type="button" className="bg-blue-600 text-white rounded px-3 py-2 text-xs disabled:opacity-50" disabled={!newSystemTag.trim()||!newSystemName.trim()||systems.some(s=>s.tag.toLowerCase()===newSystemTag.trim().toLowerCase())} onClick={addSystem}>{tr('Add system','Adicionar sistema')}</button>
          <div className="overflow-x-auto"><table className="w-full text-xs text-left"><thead className="bg-slate-100"><tr>{['TAG',tr('Name','Nome'),tr('Type','Tipo'),tr('Equipment','Equipamento'),tr('Floor','Pavimento'),tr('Sections','Trechos'),tr('Action','Ação')].map(h=><th key={h} className="p-2">{h}</th>)}</tr></thead><tbody>{systems.map(s=>{
            const count=ductSections.filter(d=>settings.ductSystemAssignments?.[d.id]===s.id).length+pipeSections.filter(d=>settings.pipeSystemAssignments?.[d.id]===s.id).length;
            return <tr key={s.id} className="border-b"><td className="p-2">{s.tag}</td><td><input className="border rounded p-1 w-32" value={s.name} onChange={e=>updateSystem(s.id,{name:e.target.value})}/></td><td>{systemKinds.find(([k])=>k===s.kind)?.[1] ?? (s.kind==='chilled_water'?tr('Chilled water (legacy)','Água gelada (anterior)'):s.kind)}</td><td><input className="border rounded p-1 w-24" value={s.equipmentTag} onChange={e=>updateSystem(s.id,{equipmentTag:e.target.value})}/></td><td><input className="border rounded p-1 w-24" value={s.floor} onChange={e=>updateSystem(s.id,{floor:e.target.value})}/></td><td>{count}</td><td><button type="button" disabled={count>0||equipmentRegister.some(e=>e.systemIds.includes(s.id))||(settings.networkNodes??[]).some(n=>n.systemId===s.id)} className="text-red-700 disabled:opacity-30" onClick={()=>{const d=Object.fromEntries(Object.entries(settings.ductSystemAssignments??{}).filter(([,v])=>v!==s.id));const p=Object.fromEntries(Object.entries(settings.pipeSystemAssignments??{}).filter(([,v])=>v!==s.id));onUpdateSettings({...settings,hvacSystems:systems.filter(x=>x.id!==s.id),ductSystemAssignments:d,pipeSystemAssignments:p});if(systemFilter===s.id)setSystemFilter('');}}>{tr('Remove','Remover')}</button></td></tr>;
          })}</tbody></table></div>
          <h3 className="font-semibold">{tr('Assign network sections','Vincular trechos da rede')}</h3>
          <label className="text-xs">{tr('Filter','Filtrar')}<select className="ml-2 border rounded p-1" value={systemFilter} onChange={e=>setSystemFilter(e.target.value)}><option value="">{tr('All sections','Todos os trechos')}</option><option value="unassigned">{tr('Unassigned','Sem sistema')}</option>{systems.map(s=><option key={s.id} value={s.id}>{s.tag}</option>)}</select></label>
          <div className="overflow-x-auto"><table className="w-full text-xs text-left"><thead className="bg-slate-100"><tr>{[tr('Section','Trecho'),tr('Medium','Fluido'),tr('Flow (m³/h)','Vazão (m³/h)'),tr('Length (m)','Comprimento (m)'),tr('System','Sistema')].map(h=><th key={h} className="p-2">{h}</th>)}</tr></thead><tbody>{[
            ...ductSections.map(s=>({id:s.id,name:s.name,medium:'air' as const,flow:s.airflowM3h,length:s.lengthM,assigned:settings.ductSystemAssignments?.[s.id]??''})),
            ...pipeSections.map(s=>({id:s.id,name:s.name,medium:'water' as const,flow:s.flowRateM3h,length:s.lengthM,assigned:settings.pipeSystemAssignments?.[s.id]??''}))
          ].filter(s=>!systemFilter||(systemFilter==='unassigned'?!s.assigned:s.assigned===systemFilter)).map(s=><tr key={s.medium+':'+s.id} className="border-b"><td className="p-2">{s.name}</td><td>{s.medium==='air'?tr('Air','Ar'):tr('Water','Água')}</td><td>{s.flow.toFixed(2)}</td><td>{s.length.toFixed(2)}</td><td><select className="border rounded p-1" value={s.assigned} onChange={e=>assignSystem(s.medium,s.id,e.target.value)}><option value="">{tr('Unassigned','Sem sistema')}</option>{systems.filter(x=>isCompatible(x.kind,s.medium)).map(x=><option key={x.id} value={x.id}>{x.tag} — {x.name}</option>)}</select></td></tr>)}</tbody></table></div>
          <p className="text-xs text-slate-500">{tr('Assignments do not change sizing calculations. System flow and critical path require network topology in the next stage.','Os vínculos não alteram os cálculos de dimensionamento. A vazão do sistema e o caminho crítico dependem da topologia da rede na próxima etapa.')}</p>
        </section> : reportTab==='topology' ? <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h2 className="font-bold text-slate-900">{tr('Network Topology','Topologia da rede')}</h2>
          <label className="block text-xs">{tr('System','Sistema')}<select className="block border rounded p-2 mt-1 w-full" value={topologySystem} onChange={e=>{setTopologySystem(e.target.value);setNodeTag('');setEqNodeId('');setQuickNode(null);setGraphSection('');}}><option value="">{tr('Select a system','Selecione um sistema')}</option>{systems.map(s=><option key={s.id} value={s.id}>{s.tag} — {s.name}</option>)}</select></label>
          {!activeSystem ? <p className="text-sm text-slate-500">{tr('Create and assign systems in HVAC Systems first.','Cadastre os sistemas e vincule os trechos primeiro em Sistemas HVAC.')}</p> : <>
            <h3 className="font-semibold">{tr('Network nodes','Nós da rede')}</h3>
            <div className="flex flex-wrap items-end gap-3 text-xs">
              <label>TAG<input className="block border rounded p-2" value={nodeTag} onChange={e=>setNodeTag(e.target.value)} placeholder="N-01"/></label>
              <label>{tr('Node type','Tipo de nó')}<select className="block border rounded p-2" value={nodeKind} onChange={e=>{setNodeKind(e.target.value as NetworkNode['kind']);setEqNodeId('');}}>{nodeKinds.map(([k,n])=><option key={k} value={k}>{n}</option>)}</select></label>
              {nodeKind==='equipment'&&<label>{tr('Registered equipment','Equipamento cadastrado')}<select className="block border rounded p-2" value={eqNodeId} onChange={e=>{setEqNodeId(e.target.value);const item=equipmentRegister.find(x=>x.id===e.target.value);if(item)setNodeTag(item.tag);}}><option value="">{tr('Manual TAG','TAG manual')}</option>{equipmentRegister.filter(e=>e.systemIds.includes(topologySystem)).map(e=><option key={e.id} value={e.id}>{e.tag}</option>)}</select></label>}
              <button type="button" className="bg-blue-600 text-white rounded px-3 py-2 disabled:opacity-50" disabled={!nodeTag.trim()||nodes.some(n=>n.tag.toLowerCase()===nodeTag.trim().toLowerCase())||(nodeKind==='equipment'&&!!eqNodeId&&!equipmentRegister.some(e=>e.id===eqNodeId&&e.systemIds.includes(topologySystem)))} onClick={()=>{onUpdateSettings({...settings,networkNodes:[...(settings.networkNodes??[]),{id:crypto.randomUUID(),systemId:topologySystem,tag:nodeTag.trim(),kind:nodeKind,equipmentId:nodeKind==='equipment'&&eqNodeId?eqNodeId:undefined}]});setNodeTag('');setEqNodeId('');}}>{tr('Add node','Adicionar nó')}</button>
            </div>
            <div className="flex flex-wrap gap-2">{nodes.map(n=><div key={n.id} className="border rounded p-2 text-xs flex gap-2 items-center"><strong>{n.tag}</strong>{nodeKinds.find(([k])=>k===n.kind)?.[1]}<button type="button" className="text-red-700 disabled:opacity-30" disabled={[...Object.values(settings.ductNetworkLinks??{}),...Object.values(settings.pipeNetworkLinks??{})].some(l=>l.fromNodeId===n.id||l.toNodeId===n.id)} onClick={()=>onUpdateSettings({...settings,networkNodes:(settings.networkNodes??[]).filter(x=>x.id!==n.id)})}>{tr('Remove','Remover')}</button></div>)}</div>
            <div className="rounded border border-slate-200 bg-slate-50 p-3 space-y-2">
              <strong className="text-sm">{tr('How to configure the network','Como configurar a rede')}</strong>
              <p className="text-xs">{tr('1. Create equipment, junction and terminal nodes. 2. Assign each section origin and destination in flow direction. 3. Review the diagram and open Calculation Report to validate.','1. Crie os nós de equipamento, junção e terminal. 2. Defina origem e destino de cada trecho no sentido do fluxo. 3. Confira o diagrama e abra Memorial de cálculo para validar.')}</p>
            </div>
            <div className="border rounded-xl p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">{tr('Automatic network diagram','Diagrama automático da rede')}</h3><label className="text-xs">Zoom <input type="range" min="50" max="150" step="10" value={graphZoom} onChange={e=>setGraphZoom(Number(e.target.value))}/> {graphZoom}%</label></div>
              <p className="text-xs text-slate-500">{tr('Logical connectivity, not physical geometry. Select a section in the diagram to edit its connections below.','Conectividade lógica, não geometria física. Selecione um trecho no diagrama para editar suas conexões abaixo.')}</p>
              {graphCycle?<p className="text-xs text-red-700">{tr('Cycle detected. Correct connections to display the directed layout.','Ciclo detectado. Corrija as conexões para exibir o diagrama direcionado.')}</p>:nodes.length===0?<p className="text-xs">{tr('Add nodes to begin.','Adicione nós para começar.')}</p>:<div className="overflow-auto max-h-[520px]"><svg width={graphWidth*graphZoom/100} height={graphHeight*graphZoom/100} viewBox={`0 0 ${graphWidth} ${graphHeight}`} role="img" aria-label={tr('Network connectivity diagram','Diagrama de conectividade da rede')}>
                <defs><marker id="network-flow-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8 Z" fill={graphColor} stroke="#475569" strokeWidth="0.7"/></marker></defs>
                {graphEdges.map(e=>{const a=graphPositions.get(e.link!.fromNodeId)!,b=graphPositions.get(e.link!.toNodeId)!,key=e.medium+':'+e.id;const d=`M${a.x+58} ${a.y} C${a.x+120} ${a.y},${b.x-120} ${b.y},${b.x-60} ${b.y}`;return <g key={key} onClick={()=>setGraphSection(key)} className="cursor-pointer"><path d={d} stroke="transparent" strokeWidth="20" fill="none"/><path d={d} stroke="#475569" strokeWidth={graphSection===key?10:8} fill="none"/><path d={d} stroke={graphColor} strokeWidth={graphSection===key?7:5} fill="none" markerEnd="url(#network-flow-arrow)"/><text x={(a.x+b.x)/2} y={(a.y+b.y)/2-9} fontSize="11" textAnchor="middle" fill="#334155" stroke="white" strokeWidth="4" paintOrder="stroke">{sectionTag(e.medium,e.id)} · {e.flow.toFixed(0)} m³/h</text></g>;})}
                {nodes.map(n=>{const p=graphPositions.get(n.id)!;return <g key={n.id}><rect x={p.x-58} y={p.y-24} width="116" height="48" rx={n.kind==='junction'?18:5} fill={n.kind==='junction'?'#fef3c7':graphColor} stroke="#475569"/><text x={p.x} y={p.y-3} textAnchor="middle" fontSize="12" fontWeight="bold" fill="#0f172a">{n.tag}</text><text x={p.x} y={p.y+12} textAnchor="middle" fontSize="10" fill="#475569">{nodeKinds.find(([k])=>k===n.kind)?.[1]}</text></g>;})}
              </svg></div>}
              <p className="text-xs text-slate-500">{topologySections.length-graphEdges.length} {tr('incomplete sections not drawn','trechos incompletos não desenhados')}</p>
            </div>
            <h3 className="font-semibold">{tr('Directed section connections','Conexões direcionadas dos trechos')}</h3>
            {quickNode&&<div className="border rounded p-3 flex flex-wrap gap-2 items-end text-xs"><label>TAG<input className="block border rounded p-2" value={quickTag} onChange={e=>setQuickTag(e.target.value)}/></label><label>{tr('Node type','Tipo de nó')}<select className="block border rounded p-2" value={quickKind} onChange={e=>setQuickKind(e.target.value as NetworkNode['kind'])}>{nodeKinds.map(([k,n])=><option key={k} value={k}>{n}</option>)}</select></label><button type="button" className="bg-blue-600 text-white rounded p-2 disabled:opacity-50" disabled={!quickTag.trim()||nodes.some(n=>n.tag.toLowerCase()===quickTag.trim().toLowerCase())} onClick={createQuickNode}>{tr('Create and connect','Criar e conectar')}</button><button type="button" onClick={()=>setQuickNode(null)}>{tr('Cancel','Cancelar')}</button></div>}
            <p className="text-xs text-slate-500">{tr('Set origin and destination in the actual flow direction. A junction is shared by all connected sections.','Defina origem e destino no sentido real do fluxo. Uma junção é compartilhada pelos trechos conectados.')}</p>
            <div className="overflow-x-auto"><table className="w-full text-xs text-left"><thead className="bg-slate-100"><tr>{[tr('Section','Trecho'),tr('Flow (m³/h)','Vazão (m³/h)'),tr('From','Origem'),tr('To','Destino'),tr('Status','Situação')].map(h=><th key={h} className="p-2">{h}</th>)}</tr></thead><tbody>{topologySections.map(s=><tr key={s.medium+':'+s.id} className={graphSection===s.medium+':'+s.id?'border-b bg-blue-50':'border-b'}><td className="p-2"><input aria-label="TAG" className="border rounded p-1 w-24 mr-2" value={sectionTag(s.medium,s.id)} onChange={e=>onUpdateSettings({...settings,networkSectionTags:{...settings.networkSectionTags,[s.medium+':'+s.id]:e.target.value}})}/>{s.name}</td><td>{s.flow.toFixed(2)}</td>{(['fromNodeId','toNodeId'] as const).map(field=><td key={field}><select className="border rounded p-1" value={nodes.some(n=>n.id===s.link?.[field])?s.link?.[field]??'':''} onChange={e=>setLink(s.medium,s.id,field,e.target.value)}><option value="">—</option>{nodes.filter(n=>n.id!==s.link?.[field==='fromNodeId'?'toNodeId':'fromNodeId']).map(n=><option key={n.id} value={n.id}>{n.tag}</option>)}</select><button type="button" className="ml-1 text-blue-700" title={tr('Create node','Criar nó')} onClick={()=>{setQuickNode({medium:s.medium,id:s.id,field});setQuickTag('');setQuickKind('junction');}}>+</button></td>)}<td className={validLink(s.link)?'text-emerald-700':'text-amber-700'}>{validLink(s.link)?tr('Linked','Vinculado'):tr('Incomplete','Incompleto')}</td></tr>)}</tbody></table></div>
            <p className="text-sm">{topologySections.filter(s=>validLink(s.link)).length} / {topologySections.length} {tr('sections linked','trechos vinculados')}</p>
            <p className="text-xs text-amber-700">{tr('Link completeness does not certify network connectivity, flow balance or critical path. Open Calculation Report to run these checks.','O preenchimento dos vínculos não certifica conectividade, balanço de vazão ou caminho crítico. Abra Memorial de cálculo para executar essas verificações.')}</p>
          </>}
        </section> : reportTab==='equipment' ? <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h2 className="font-bold">{tr('Central Equipment Register','Cadastro centralizado de equipamentos')}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
            <label>{tr('Category','Categoria')}<select className="block w-full border rounded p-2" value={eqMedium} onChange={e=>{const m=e.target.value as EquipmentRecord['medium'];setEqMedium(m);setEqType(equipmentTypes[m][0][0]);}}><option value="air">{tr('Airside','Aeráulico')}</option><option value="water">{tr('Hydronic','Hidráulico')}</option></select></label>
            <label>{tr('Equipment type','Tipo de equipamento')}<select className="block w-full border rounded p-2" value={eqType} onChange={e=>setEqType(e.target.value)}>{equipmentTypes[eqMedium].map(([id,en,pt])=><option key={id} value={id}>{tr(en,pt)}</option>)}</select></label>
            <label>TAG<input className="block w-full border rounded p-2" value={eqTag} onChange={e=>setEqTag(e.target.value)}/></label>
            <label>{tr('Manufacturer','Fabricante')}<input className="block w-full border rounded p-2" value={eqManufacturer} onChange={e=>setEqManufacturer(e.target.value)}/></label>
            <label>{tr('Model','Modelo')}<input className="block w-full border rounded p-2" value={eqModel} onChange={e=>setEqModel(e.target.value)}/></label>
          </div>
          <button type="button" className="bg-blue-600 text-white rounded px-3 py-2 text-xs disabled:opacity-50" disabled={!eqTag.trim()||equipmentRegister.some(e=>e.tag.toLowerCase()===eqTag.trim().toLowerCase())} onClick={()=>{onUpdateSettings({...settings,equipmentRegister:[...equipmentRegister,{id:crypto.randomUUID(),tag:eqTag.trim(),medium:eqMedium,type:eqType,manufacturer:eqManufacturer.trim(),model:eqModel.trim(),systemIds:[]}]});setEqTag('');setEqManufacturer('');setEqModel('');}}>{tr('Add equipment','Adicionar equipamento')}</button>
          {equipmentRegister.map(e=>{const t=equipmentTypes[e.medium].find(x=>x[0]===e.type);return <div key={e.id} className="border rounded p-3 space-y-2 text-xs">
            <div className="flex justify-between"><strong>{e.tag} — {t?tr(t[1],t[2]):e.type}</strong><button type="button" className="text-red-700 disabled:opacity-30" disabled={e.systemIds.length>0||(settings.networkNodes??[]).some(n=>n.equipmentId===e.id)} onClick={()=>onUpdateSettings({...settings,equipmentRegister:equipmentRegister.filter(x=>x.id!==e.id)})}>{tr('Remove','Remover')}</button></div>
            <div className="grid grid-cols-2 gap-2"><label>{tr('Manufacturer','Fabricante')}<input className="block border rounded p-1 w-full" value={e.manufacturer} onChange={v=>saveEquipment(e.id,{manufacturer:v.target.value})}/></label><label>{tr('Model','Modelo')}<input className="block border rounded p-1 w-full" value={e.model} onChange={v=>saveEquipment(e.id,{model:v.target.value})}/></label></div>
            <p className="font-semibold">{tr('Linked HVAC systems','Sistemas HVAC vinculados')}</p>
            <div className="flex flex-wrap gap-3">{systems.map(s=><label key={s.id}><input type="checkbox" checked={e.systemIds.includes(s.id)} disabled={e.systemIds.includes(s.id)&&(settings.networkNodes??[]).some(n=>n.systemId===s.id&&n.equipmentId===e.id)} onChange={v=>saveEquipment(e.id,{systemIds:v.target.checked?[...e.systemIds,s.id]:e.systemIds.filter(id=>id!==s.id)})}/> {s.tag} — {s.name}</label>)}</div>
          </div>;})}
          <p className="text-xs text-slate-500">{tr('Equipment can serve air and water systems. Connections and performance must be verified separately.','Um equipamento pode atender sistemas de ar e água. As conexões e o desempenho devem ser verificados separadamente.')}</p>
        </section> : reportTab==='calculations' ? <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h2 className="font-bold">{tr('Critical Path Calculation','Cálculo do caminho crítico')}</h2>
          <div className="grid sm:grid-cols-2 gap-3 text-xs">
            <label>{tr('System','Sistema')}<select className="block w-full border rounded p-2" value={criticalSystem} onChange={e=>setCriticalSystem(e.target.value)}><option value="">{tr('Select a system','Selecione um sistema')}</option>{systems.map(s=><option key={s.id} value={s.id}>{s.tag} — {s.name}</option>)}</select></label>
            <label>{tr('Flow balance tolerance (%)','Tolerância de balanço de vazão (%)')}<input type="number" min="0" max="10" step="0.5" className="block w-full border rounded p-2" value={flowTolerance} onChange={e=>setFlowTolerance(Math.min(10,Math.max(0,Number(e.target.value)||0)))}/></label>
          </div>
          {criticalSystem&&<>
            {criticalResult.errors.map(code=><p key={code} className="text-xs text-red-700">{({
              empty:tr('No assigned sections.','Nenhum trecho vinculado.'),
              mixed:tr('Air and water cannot share a calculation.','Ar e água não podem compartilhar um cálculo.'),
              invalid:tr('Incomplete connections or invalid flow/loss.','Conexões incompletas ou vazão/perda inválida.'),
              unused:tr('Unused network nodes.','Existem nós sem conexão.'),
              cycle:tr('Directed cycle detected; loop analysis is not supported.','Ciclo direcionado detectado; análise de malhas não suportada.'),
              disconnected:tr('Disconnected network.','Rede desconectada.'),
              multiple:tr('Multiple sources and sinks require separate network analysis.','Múltiplas origens e destinos exigem análise separada.'),
              boundary:tr('A junction cannot be an open network endpoint.','Uma junção não pode ser uma extremidade aberta.'),
              balance:tr('Flow imbalance exceeds tolerance.','Desequilíbrio de vazão acima da tolerância.')
            } as Record<string,string>)[code]}</p>)}
            {criticalResult.balances.length>0&&<div className="overflow-x-auto"><table className="w-full text-xs text-left"><thead><tr>{[tr('Node','Nó'),tr('In (m³/h)','Entrada (m³/h)'),tr('Out (m³/h)','Saída (m³/h)'),tr('Deviation','Desvio')].map(x=><th key={x} className="p-2">{x}</th>)}</tr></thead><tbody>{criticalResult.balances.map(b=><tr key={b.tag} className="border-t"><td>{b.tag}</td><td>{b.incoming.toFixed(2)}</td><td>{b.outgoing.toFixed(2)}</td><td className={b.deviation>flowTolerance?'text-red-700':'text-emerald-700'}>{b.deviation.toFixed(2)}%</td></tr>)}</tbody></table></div>}
            {criticalResult.paths.length>0&&<>
              <div className="bg-blue-50 rounded p-4"><p className="text-xs">{tr('Maximum calculated path loss','Maior perda de carga calculada no percurso')}</p><strong className="text-2xl">{criticalResult.paths[0].loss.toFixed(2)} {criticalResult.medium==='air'?'Pa':'m'}</strong><p className="text-xs">{criticalResult.paths[0].start} → {criticalResult.paths[0].end}</p></div>
              <div className="overflow-x-auto"><table className="w-full text-xs text-left"><thead><tr>{[tr('Route','Percurso'),tr('Sections','Trechos'),tr('Endpoint flow (m³/h)','Vazão na extremidade (m³/h)'),tr('Loss','Perda')].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{criticalResult.paths.map((p,i)=><tr key={i} className="border-t"><td>{p.start} → {p.end}</td><td>{p.sections.join(' → ')}</td><td>{p.flow.toFixed(2)}</td><td>{p.loss.toFixed(2)} {criticalResult.medium==='air'?'Pa':'m'}</td></tr>)}</tbody></table></div>
            </>}
            <p className="text-xs text-amber-700">{tr('Uses existing section losses only. Hydraulic results are partial path losses, not complete pump head. Equipment losses, static elevation where applicable, and supply/return circuit pairing are not included automatically.','Utiliza apenas as perdas existentes dos trechos. Resultados hidráulicos são perdas parciais do percurso, não altura manométrica completa. Perdas de equipamentos, desnível quando aplicável e pareamento avanço/retorno não são incluídos automaticamente.')}</p>
          </>}
        </section> : reportTab!=='report' ? <section className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
          <h2 className="font-bold text-slate-900">{reportTabs.find(([id])=>id===reportTab)?.[1]}</h2>
          <p className="text-sm text-slate-500">{tr('Reserved for the next development stages. Existing calculations and exports remain available in Report.','Área reservada para as próximas etapas de desenvolvimento. Os cálculos e exportações existentes continuam disponíveis em Relatório.')}</p>
          <button type="button" className="border rounded px-3 py-2 text-xs" onClick={()=>setReportTab('report')}>{tr('Open existing report','Abrir relatório existente')}</button>
        </section> : null}
      </div>
      {reportTab==='report' && <TechnicalReportPanel settings={settings} ducts={ductSections} pipes={pipeSections} language={language} tolerance={flowTolerance} analyze={calculateCriticalResult} tag={sectionTag}/>}
      <div className="hidden print:block">
      {/* Top Header & Report Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                Official Engineering Document
              </span>
              <span className="text-xs text-slate-400 font-mono">
                {settings.projectNumber || 'EFC-2026-001'} · {settings.revision || 'Rev 01'}
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              EndyFlowCalc Design Report
            </h1>
            <p className="text-xs text-slate-500">
              Customizable HVAC ductwork &amp; hydronic piping engineering report, technical schedules, and Bill of Quantities (BOQ).
            </p>
          </div>

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowReportConfigModal(true)}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors cursor-pointer"
              title="Customize project name, signatories, logo, and report content"
            >
              <Sliders className="w-3.5 h-3.5 text-blue-600" />
              <span>{tr("Report Options & Approvals", "Opções do relatório e aprovações")}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCostSettingsModal(true)}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors cursor-pointer"
              title="Set rates for sheet metal, insulation, and labor"
            >
              <span>{tr("Unit Rates", "Preços unitários")}</span>
            </button>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleExportBoqCsv}
                className="flex items-center gap-1 px-3 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors cursor-pointer"
                title="Export Bill of Quantities takeoff to CSV spreadsheet"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                <span>{tr("BOQ CSV", "Quantitativos CSV")}</span>
              </button>

              <button
                type="button"
                onClick={handleExportSchedulesCsv}
                className="flex items-center gap-1 px-3 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors cursor-pointer"
                title="Export Duct and Piping sizing schedules to CSV"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-indigo-600" />
                <span>{tr("Schedules CSV", "Tabelas CSV")}</span>
              </button>

              <button
                type="button"
                onClick={handlePrint}
                className="hidden sm:flex items-center gap-1 px-3 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors cursor-pointer"
                title="Print report or save as PDF via system print dialog"
              >
                <Printer className="w-3.5 h-3.5 text-slate-600" />
                <span>{tr("Print", "Imprimir")}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportPdf}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors shadow-sm cursor-pointer"
              title="Generate and download customized PDF Design Report"
            >
              <FileDown className="w-4 h-4" />
              <span>{tr("Download PDF Report", "Baixar relatório PDF")}</span>
            </button>
          </div>
        </div>

        {/* Quick Section Flexibility Toggles Bar */}
        <div className="mt-4 pt-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-slate-700 flex items-center gap-1 text-[11px] uppercase tracking-wider">
              <Eye className="w-3.5 h-3.5 text-slate-400" />
              Report Sections:
            </span>

            {/* Duct Schedule Toggle */}
            <button
              type="button"
              onClick={() => handleToggleOption('includeDuctSchedule')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                reportOptions.includeDuctSchedule
                  ? 'bg-blue-100 text-blue-800 border border-blue-200'
                  : 'bg-slate-100 text-slate-400 border border-slate-200 line-through'
              }`}
            >
              {reportOptions.includeDuctSchedule && <Check className="w-3 h-3 text-blue-600" />}
              Ductwork Schedule
            </button>

            {/* Pipe Schedule Toggle */}
            <button
              type="button"
              onClick={() => handleToggleOption('includePipeSchedule')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                reportOptions.includePipeSchedule
                  ? 'bg-blue-100 text-blue-800 border border-blue-200'
                  : 'bg-slate-100 text-slate-400 border border-slate-200 line-through'
              }`}
            >
              {reportOptions.includePipeSchedule && <Check className="w-3 h-3 text-blue-600" />}
              Hydronic Schedule
            </button>

            {/* BOQ Toggle & Pricing Mode */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleToggleOption('includeBoq')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                  reportOptions.includeBoq
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                    : 'bg-slate-100 text-slate-400 border border-slate-200 line-through'
                }`}
              >
                {reportOptions.includeBoq && <Check className="w-3 h-3 text-emerald-600" />}
                BOQ Takeoff
              </button>

              {reportOptions.includeBoq && (
                <button
                  type="button"
                  onClick={() => handleToggleOption('includeBoqPricing')}
                  className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                    reportOptions.includeBoqPricing !== false
                      ? 'bg-amber-100 text-amber-900 border border-amber-300'
                      : 'bg-slate-100 text-slate-600 border border-slate-300'
                  }`}
                  title={
                    reportOptions.includeBoqPricing !== false
                      ? 'Currently: With Pricing (Click to change to Without Pricing)'
                      : 'Currently: Without Pricing (Click to change to With Pricing)'
                  }
                >
                  <Tag className="w-3 h-3 text-amber-700" />
                  <span>{reportOptions.includeBoqPricing !== false ? 'With Pricing' : 'Without Pricing'}</span>
                </button>
              )}
            </div>

            {/* Approval Block Toggle */}
            <button
              type="button"
              onClick={() => handleToggleOption('includeApprovalBlock')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                reportOptions.includeApprovalBlock
                  ? 'bg-indigo-100 text-indigo-800 border border-indigo-200'
                  : 'bg-slate-100 text-slate-400 border border-slate-200 line-through'
              }`}
            >
              {reportOptions.includeApprovalBlock && <Check className="w-3 h-3 text-indigo-600" />}
              Approval Sign-Off Block
            </button>
          </div>

          {/* Company Logo Widget in Header */}
          <div className="flex items-center gap-2">
            {settings.companyLogo ? (
              <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 px-2 py-1 rounded-md">
                <img
                  src={settings.companyLogo}
                  alt="Company Logo"
                  className="h-5 max-w-[80px] object-contain"
                />
                <span className="text-[11px] font-medium text-slate-700">{tr("Logo Applied", "Logotipo aplicado")}</span>
                <button
                  type="button"
                  onClick={handleRemoveLogo}
                  className="text-slate-400 hover:text-rose-600 ml-1 p-0.5 cursor-pointer"
                  title="Remove logo"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
              >
                <Upload className="w-3 h-3 text-slate-500" />
                <span>{tr("Upload Company Logo", "Enviar logotipo da empresa")}</span>
              </button>
            )}
          </div>
        </div>

        {logoUploadError && (
          <div className="mt-2 text-xs text-rose-600 bg-rose-50 px-3 py-1.5 rounded-md border border-rose-200">
            {logoUploadError}
          </div>
        )}
      </div>

      {/* =========================================================================
          FORMAL REPORT DOCUMENT PREVIEW (Matches PDF & Print Layout)
      ========================================================================= */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-md overflow-hidden print:border-none print:shadow-none">
        {/* Document Header Band */}
        <div className="bg-slate-900 text-white p-6 relative border-b-2 border-blue-600">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-xs uppercase font-mono tracking-widest text-blue-400 mb-1">
                HVAC &amp; Hydronic Engineering Specification
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                EndyFlowCalc Design Report
              </h2>
              <div className="text-xs text-slate-300 mt-1 max-w-2xl">
                Air Duct Friction &amp; Hydronic Head Loss Calculations · SMACNA Gauge Verification · Bill of Quantities
              </div>
            </div>

            {/* Uploaded Company Logo or Official Seal */}
            <div className="shrink-0 flex items-center justify-start sm:justify-end">
              {settings.companyLogo ? (
                <div className="bg-white p-2 rounded-lg shadow-sm border border-slate-200">
                  <img
                    src={settings.companyLogo}
                    alt="Company Logo"
                    className="h-12 max-w-[160px] object-contain"
                  />
                </div>
              ) : (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="group cursor-pointer border border-dashed border-slate-600 hover:border-blue-400 rounded-lg p-2.5 text-center bg-slate-800/60 hover:bg-slate-800 transition-colors"
                  title="Click to upload custom company logo"
                >
                  <div className="flex items-center gap-1.5 text-xs text-slate-300 group-hover:text-blue-300 font-medium">
                    <ImageIcon className="w-4 h-4 text-slate-400 group-hover:text-blue-400" />
                    <span>{tr("Upload Company Logo", "Enviar logotipo da empresa")}</span>
                  </div>
                  <span className="text-[10px] text-slate-400 block mt-0.5">PNG, JPG, SVG</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Project Metadata Card */}
        {reportOptions.includeMetadata !== false && (
          <div className="p-6 bg-slate-50/80 border-b border-slate-200">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                <Building className="w-3.5 h-3.5 text-slate-500" />
                Project Details &amp; Engineering Scope
              </span>
              <button
                type="button"
                onClick={() => setShowReportConfigModal(true)}
                className="text-xs font-semibold text-blue-600 hover:text-blue-800 underline cursor-pointer"
              >
                Edit Metadata
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-2xs">
                <span className="text-slate-400 font-medium block text-[10px] uppercase">{tr("Project Name", "Nome do projeto")}</span>
                <span className="text-slate-900 font-bold text-sm block mt-0.5 truncate" title={settings.projectName}>
                  {settings.projectName || 'Central HVAC Plant'}
                </span>
                <span className="text-slate-500 text-[11px] block mt-0.5 truncate">
                  Client: {settings.clientName || reportOptions.clientName || 'Commercial Facility'}
                </span>
              </div>

              <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-2xs">
                <span className="text-slate-400 font-medium block text-[10px] uppercase">{tr("Job Reference", "Referência do projeto")}</span>
                <span className="text-slate-900 font-mono font-bold text-sm block mt-0.5">
                  {settings.projectNumber || reportOptions.projectNumber || 'EFC-2026-001'}
                </span>
                <span className="text-slate-500 text-[11px] block mt-0.5">
                  Revision: {settings.revision || reportOptions.revision || 'Rev 01'}
                </span>
              </div>

              <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-2xs">
                <span className="text-slate-400 font-medium block text-[10px] uppercase">{tr("Lead Designer", "Projetista responsável")}</span>
                <span className="text-slate-900 font-bold text-sm block mt-0.5 truncate">
                  {approval.preparedBy.name || settings.designerName || 'Lead Mechanical Engineer'}
                </span>
                <span className="text-slate-500 text-[11px] block mt-0.5 truncate">
                  {approval.preparedBy.title || 'HVAC Design Engineer'}
                </span>
              </div>

              <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-2xs">
                <span className="text-slate-400 font-medium block text-[10px] uppercase">{tr("Standards & Fluid", "Normas e fluido")}</span>
                <span className="text-slate-900 font-medium text-xs block mt-0.5">
                  ASHRAE Fundamentals &amp; SMACNA
                </span>
                <span className="text-slate-500 text-[11px] block mt-0.5">
                  Water: {settings.waterTempC}°C · Env: {settings.installationType}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Executive KPI Summary Cards */}
        {reportOptions.includeKpiSummary !== false && (
          <div className="p-6 border-b border-slate-200">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  {tr("Total Duct Static Drop", "Perda de pressão estática total dos dutos")}
                </div>
                <div className="text-xl font-bold font-mono text-slate-900 mt-1">
                  {totalDuctStaticPa.toFixed(0)} Pa
                </div>
                <div className="text-xs text-slate-500 font-mono">
                  {Units.paToInWg(totalDuctStaticPa).toFixed(2)} in.wg · {totalDuctLengthM.toFixed(1)}m length
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  {tr("Hydronic Total Head Loss", "Perda de carga total da rede hidráulica")}
                </div>
                <div className="text-xl font-bold font-mono text-slate-900 mt-1">
                  {totalPipeHeadM.toFixed(2)} m
                </div>
                <div className="text-xs text-slate-500 font-mono">
                  {(totalPipeHeadM * 3.28084).toFixed(1)} ft hd · {(totalPipeHeadM * 9.80665).toFixed(1)} kPa
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  {tr("Sheet Metal Weight", "Peso das chapas metálicas")}
                </div>
                <div className="text-xl font-bold font-mono text-slate-900 mt-1">
                  {Math.round(totalDuctWeightKg).toLocaleString()} kg
                </div>
                <div className="text-xs text-slate-500 font-mono">
                  {Math.round(Units.kgToLb(totalDuctWeightKg)).toLocaleString()} lbs · ASTM A653
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  {reportOptions.includeBoq
                    ? reportOptions.includeBoqPricing !== false
                      ? tr("Project Material Estimate", "Estimativa de materiais do projeto")
                      : tr("Total Takeoff Line Items", "Total de itens do quantitativo")
                    : tr("Total Conduit Length", "Comprimento total das redes")}
                </div>
                <div className="text-xl font-bold font-mono text-blue-700 mt-1">
                  {reportOptions.includeBoq
                    ? reportOptions.includeBoqPricing !== false
                      ? `${settings.currencySymbol}${Math.round(totalCost).toLocaleString()}`
                      : `${boqItems.length} Items`
                    : `${(totalDuctLengthM + totalPipeLengthM).toFixed(1)} m`}
                </div>
                <div className="text-xs text-slate-500">
                  {reportOptions.includeBoq
                    ? reportOptions.includeBoqPricing !== false
                      ? `${boqItems.length} ${tr('Takeoff Line Items','itens do quantitativo')}`
                      : `Unpriced Material Takeoff · ${(totalDuctLengthM + totalPipeLengthM).toFixed(1)}m total`
                    : `${ductSections.length} Ducts · ${pipeSections.length} Pipes`}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SECTION 1: DUCTWORK SIZING SCHEDULE (OPTIONAL) */}
        {reportOptions.includeDuctSchedule && ductSections.length > 0 && (
          <div className="p-6 border-b border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                  <span>{tr("1. HVAC Ductwork Network Sizing Schedule", "1. Tabela de dimensionamento da rede de dutos")}</span>
                  <span className="text-[11px] font-normal normal-case text-slate-500 font-mono">
                    ({ductSections.length} sections)
                  </span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Computed via ASHRAE Equal Friction Method (canonical air density 1.204 kg/m³, temperature 20°C).
                </p>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-900 text-white font-semibold">
                    <th className="py-2 px-3 text-center w-10">#</th>
                    <th className="py-2 px-3">{tr("Section Description", "Descrição do trecho")}</th>
                    <th className="py-2 px-3 text-right">{tr("Airflow", "Vazão de ar")}</th>
                    <th className="py-2 px-3 text-center">{tr("Dimensions", "Dimensões")}</th>
                    <th className="py-2 px-3 text-right">{tr("Velocity", "Velocidade")}</th>
                    <th className="py-2 px-3 text-right">{tr("Unit Loss", "Perda unitária")}</th>
                    <th className="py-2 px-3 text-right">{tr("Length", "Comprimento")}</th>
                    <th className="py-2 px-3 text-right">{tr("Straight ΔP", "ΔP distribuída")}</th>
                    <th className="py-2 px-3 text-right">{tr("Fittings ΔP", "ΔP localizada")}</th>
                    <th className="py-2 px-3 text-right">{tr("Total ΔP", "ΔP total")}</th>
                    <th className="py-2 px-3 text-center">SMACNA</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ductSections.map((s, idx) => (
                    <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-2 px-3 text-center font-mono text-slate-400">{idx + 1}</td>
                      <td className="py-2 px-3 font-semibold text-slate-900">{s.name}</td>
                      <td className="py-2 px-3 text-right font-mono text-slate-700">{s.airflowM3h} m³/h</td>
                      <td className="py-2 px-3 text-center font-mono text-slate-800">
                        {s.shape === 'round' ? `Ø${s.diameterMm} mm` : `${s.widthMm} × ${s.heightMm} mm`}
                      </td>
                      <td className="py-2 px-3 text-right font-mono text-slate-700">{s.velocityMs.toFixed(2)} m/s</td>
                      <td className="py-2 px-3 text-right font-mono text-slate-700">
                        {s.unitFrictionRatePaM.toFixed(2)} Pa/m
                      </td>
                      <td className="py-2 px-3 text-right font-mono text-slate-700">{s.lengthM} m</td>
                      <td className="py-2 px-3 text-right font-mono text-slate-600">
                        {s.straightPressureDropPa.toFixed(1)} Pa
                      </td>
                      <td className="py-2 px-3 text-right font-mono text-slate-600">
                        {s.fittingsPressureDropPa.toFixed(1)} Pa
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-blue-700">
                        {s.totalPressureDropPa.toFixed(1)} Pa
                      </td>
                      <td className="py-2 px-3 text-center font-mono font-medium text-slate-700">
                        {s.sheetGaugeGa} Ga
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SECTION 2: HYDRONIC PIPING SIZING SCHEDULE (OPTIONAL) */}
        {reportOptions.includePipeSchedule && pipeSections.length > 0 && (
          <div className="p-6 border-b border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                  <span>{tr("2. Hydronic Piping Network Sizing Schedule", "2. Tabela de dimensionamento da rede hidráulica")}</span>
                  <span className="text-[11px] font-normal normal-case text-slate-500 font-mono">
                    ({pipeSections.length} sections)
                  </span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Darcy-Weisbach friction &amp; Colebrook-White formulations at fluid temperature of {settings.waterTempC}°C.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-900 text-white font-semibold">
                    <th className="py-2 px-3 text-center w-10">#</th>
                    <th className="py-2 px-3">{tr("Conduit Description", "Descrição da tubulação")}</th>
                    <th className="py-2 px-3 text-center">{tr("Nominal Size", "Diâmetro nominal")}</th>
                    <th className="py-2 px-3 text-right">{tr("Flow Rate", "Vazão")}</th>
                    <th className="py-2 px-3 text-right">{tr("Velocity", "Velocidade")}</th>
                    <th className="py-2 px-3 text-right">{tr("Reynolds Re", "Reynolds Re")}</th>
                    <th className="py-2 px-3 text-right">{tr("Friction f", "Atrito f")}</th>
                    <th className="py-2 px-3 text-right">{tr("Length", "Comprimento")}</th>
                    <th className="py-2 px-3 text-right">{tr("Pipe Head", "Perda na tubulação")}</th>
                    <th className="py-2 px-3 text-right">{tr("Valves Head", "Perda nas válvulas")}</th>
                    <th className="py-2 px-3 text-right">{tr("Total Head", "Perda total")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pipeSections.map((s, idx) => (
                    <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-2 px-3 text-center font-mono text-slate-400">{idx + 1}</td>
                      <td className="py-2 px-3 font-semibold text-slate-900">{s.name}</td>
                      <td className="py-2 px-3 text-center font-mono font-medium text-slate-800">{s.nominalSize}</td>
                      <td className="py-2 px-3 text-right font-mono text-slate-700">{s.flowRateM3h.toFixed(1)} m³/h</td>
                      <td className="py-2 px-3 text-right font-mono text-slate-700">{s.velocityMs.toFixed(2)} m/s</td>
                      <td className="py-2 px-3 text-right font-mono text-slate-600">
                        {Math.round(s.reynoldsNumber).toLocaleString()}
                      </td>
                      <td className="py-2 px-3 text-right font-mono text-slate-600">{s.frictionFactor.toFixed(4)}</td>
                      <td className="py-2 px-3 text-right font-mono text-slate-700">{s.lengthM} m</td>
                      <td className="py-2 px-3 text-right font-mono text-slate-600">{s.straightHeadLossM.toFixed(2)} m</td>
                      <td className="py-2 px-3 text-right font-mono text-slate-600">{s.fittingsHeadLossM.toFixed(2)} m</td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-blue-700">{s.totalHeadLossM.toFixed(2)} m</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SECTION 3: BILL OF QUANTITIES (BOQ) & PRICING (OPTIONAL) */}
        {reportOptions.includeBoq && (
          <div className="p-6 border-b border-slate-200 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                  <span>
                    {tr("3. Consolidated Bill of Quantities (BOQ) -", "3. Lista consolidada de quantitativos (BOQ) —")}{' '}
                    {reportOptions.includeBoqPricing !== false
                      ? tr("Commercial Takeoff & Pricing", "Quantitativos e orçamento")
                      : tr("Unpriced Material Takeoff", "Quantitativos sem preços")}
                  </span>
                  <span className="text-[11px] font-normal normal-case text-slate-500 font-mono">
                    ({filteredItems.length} {tr('items','itens')})
                  </span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {reportOptions.includeBoqPricing !== false
                    ? tr("Itemized schedule of ductwork, fittings, fire dampers, hydronic piping, and valves with unit rates and extended budgets.", "Lista detalhada de dutos, conexões, registros corta-fogo, tubulações hidráulicas e válvulas, com preços unitários e totais.")
                    : 'Unpriced engineering material takeoff with specifications, quantities, and weight schedules for tender / procurement.'}
                </p>
              </div>

              {/* Category Filter and Search */}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder={tr("Search items...", "Pesquisar itens...")}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="bg-slate-50 border border-slate-300 rounded px-2.5 py-1 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Filter pills */}
            <div className="flex items-center gap-1 overflow-x-auto pb-1">
              {categories.map((cat) => (
                <button
                  key={language === 'pt-BR' ? ({"All":"Todos","Weather Louvres":"Venezianas externas","Filters":"Filtros","Silencers":"Atenuadores acústicos","Diffusers & Grilles":"Difusores e grelhas","Dampers & VCD":"Registros e VCD","Coils & Heaters":"Serpentinas e aquecedores","Elbows & Bends":"Curvas","Ductwork":"Dutos","Duct Fittings":"Conexões de dutos","Piping":"Tubulações","Pipe Fittings & Valves":"Conexões e válvulas","Insulation & Accessories":"Isolamento e acessórios"} as Record<string,string>)[cat] ?? cat : cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-2.5 py-0.5 text-xs rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-slate-900 text-white font-medium'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Table */}
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-900 text-white font-semibold">
                    <th className="py-2.5 px-3 text-center w-14">{tr("Code", "Código")}</th>
                    <th className="py-2.5 px-3 w-28">{tr("Category", "Categoria")}</th>
                    {reportOptions.includeBoqPricing !== false ? (
                      <>
                        <th className="py-2.5 px-3">{tr("Description & Specification", "Descrição e especificação")}</th>
                        <th className="py-2.5 px-3 text-right w-18">{tr("Qty", "Qtd.")}</th>
                        <th className="py-2.5 px-3 text-center w-12">{tr("Unit", "Unidade")}</th>
                        <th className="py-2.5 px-3 text-right w-22">{tr("Total Weight", "Peso total")}</th>
                        <th className="py-2.5 px-3 text-right w-22">{tr("Unit Rate", "Preço unitário")}</th>
                        <th className="py-2.5 px-3 text-right w-26">{tr("Total Amount", "Valor total")}</th>
                      </>
                    ) : (
                      <>
                        <th className="py-2.5 px-3">{tr("Description", "Descrição")}</th>
                        <th className="py-2.5 px-3">{tr("Specification", "Especificação")}</th>
                        <th className="py-2.5 px-3 text-right w-18">{tr("Qty", "Qtd.")}</th>
                        <th className="py-2.5 px-3 text-center w-12">{tr("Unit", "Unidade")}</th>
                        <th className="py-2.5 px-3 text-right w-24">{tr("Total Weight", "Peso total")}</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredItems.length === 0 ? (
                    <tr>
                      <td
                        colSpan={reportOptions.includeBoqPricing !== false ? 8 : 7}
                        className="py-6 text-center text-slate-500"
                      >
                        {tr("No items match the selected filter.", "Nenhum item corresponde ao filtro selecionado.")}
                      </td>
                    </tr>
                  ) : (
                    filteredItems.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-2.5 px-3 text-center font-mono font-medium text-slate-500">
                          {item.itemCode}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-700">{item.category}</td>
                        {reportOptions.includeBoqPricing !== false ? (
                          <>
                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-slate-900">{item.description}</div>
                              <div className="text-[11px] text-slate-500 mt-0.5">{item.specification}</div>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                              {item.quantity}
                            </td>
                            <td className="py-2.5 px-3 text-center text-slate-500">{item.unit}</td>
                            <td className="py-2.5 px-3 text-right font-mono text-slate-600">
                              {item.totalWeightKg !== undefined ? `${item.totalWeightKg} kg` : '-'}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono text-slate-600">
                              {settings.currencySymbol}
                              {item.unitRate.toFixed(2)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                              {settings.currencySymbol}
                              {item.totalCost.toLocaleString()}
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="py-2.5 px-3 font-semibold text-slate-900">{item.description}</td>
                            <td className="py-2.5 px-3 text-slate-500">{item.specification}</td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                              {item.quantity}
                            </td>
                            <td className="py-2.5 px-3 text-center text-slate-500">{item.unit}</td>
                            <td className="py-2.5 px-3 text-right font-mono text-slate-700 font-medium">
                              {item.totalWeightKg !== undefined ? `${item.totalWeightKg} kg` : '-'}
                            </td>
                          </>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot>
                  {reportOptions.includeBoqPricing !== false ? (
                    <tr className="bg-slate-50 border-t-2 border-slate-200 font-bold text-slate-900">
                      <td colSpan={3} className="py-3 px-3 text-right uppercase tracking-wider text-[11px] text-slate-500">
                        {tr("Total Project Material Takeoff", "Quantitativo total de materiais do projeto")}
                      </td>
                      <td colSpan={2}></td>
                      <td className="py-3 px-3 text-right font-mono">
                        {Math.round(totalDuctWeightKg).toLocaleString()} kg
                      </td>
                      <td></td>
                      <td className="py-3 px-3 text-right font-mono text-sm text-blue-700">
                        {settings.currencySymbol}
                        {Math.round(totalCost).toLocaleString()}
                      </td>
                    </tr>
                  ) : (
                    <tr className="bg-slate-50 border-t-2 border-slate-200 font-bold text-slate-900">
                      <td colSpan={4} className="py-3 px-3 text-right uppercase tracking-wider text-[11px] text-slate-500">
                        Total Material Schedule Weight ({filteredItems.length} items)
                      </td>
                      <td colSpan={2}></td>
                      <td className="py-3 px-3 text-right font-mono text-sm text-slate-900">
                        {Math.round(totalDuctWeightKg).toLocaleString()} kg
                      </td>
                    </tr>
                  )}
                </tfoot>
              </table>
            </div>
          </div>
        )}

        {/* SECTION 4: APPROVAL SECTION (EMULATES IMAGE 2) */}
        {reportOptions.includeApprovalBlock && (
          <div className="p-6 border-b border-slate-200 bg-white space-y-4">
            {/* Header matching Image 2: Navy Accent Bar + Soft Strip + APPROVALS */}
            <div className="flex items-stretch overflow-hidden rounded-sm border border-slate-200/80 shadow-2xs">
              <div className="w-2.5 sm:w-3 bg-[#0a192f] shrink-0" />
              <div className="flex-1 bg-[#f0f4f8] px-4 py-2 flex items-center justify-between">
                <span className="font-extrabold text-[#0a192f] text-sm tracking-wider uppercase">
                  {tr("APPROVALS", "APROVAÇÕES")}
                </span>
                <button
                  type="button"
                  onClick={() => setShowReportConfigModal(true)}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-800 underline cursor-pointer"
                >
                  {tr("Edit Signatories", "Editar responsáveis")}
                </button>
              </div>
            </div>

            {/* 3 Side-by-Side Bordered Boxes (Image 2 layout) */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {/* Box 1: PREPARED BY */}
              <div className="rounded-lg border-2 border-[#cbd5e1] bg-white p-4 shadow-2xs space-y-2.5">
                <div className="font-extrabold text-[#0a192f] text-xs uppercase tracking-wider">
                  {tr("PREPARED BY", "ELABORADO POR")}
                </div>
                <div className="space-y-2 text-xs text-slate-700">
                  <div className="flex items-center gap-2">
                    <span className="text-slate-600 font-medium shrink-0">{tr("Signature:", "Assinatura:")}</span>
                    <span className="text-slate-400 select-none tracking-widest text-xs font-mono font-bold overflow-hidden truncate">
                      ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-slate-600 font-medium shrink-0">{tr("Name:", "Nome:")}</span>
                    <div className="flex-1 border-b border-slate-500 min-h-[19px] px-1 text-slate-900 font-semibold truncate">
                      {approval.preparedBy.name || ''}
                    </div>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-slate-600 font-medium shrink-0">{tr("Date:", "Data:")}</span>
                    <div className="w-36 border-b border-slate-500 min-h-[19px] px-1 text-slate-900 font-mono text-xs truncate">
                      {approval.preparedBy.date || ''}
                    </div>
                  </div>
                </div>
              </div>

              {/* Box 2: CHECKED BY */}
              <div className="rounded-lg border-2 border-[#cbd5e1] bg-white p-4 shadow-2xs space-y-2.5">
                <div className="font-extrabold text-[#0a192f] text-xs uppercase tracking-wider">
                  {tr("CHECKED BY", "VERIFICADO POR")}
                </div>
                <div className="space-y-2 text-xs text-slate-700">
                  <div className="flex items-center gap-2">
                    <span className="text-slate-600 font-medium shrink-0">{tr("Signature:", "Assinatura:")}</span>
                    <span className="text-slate-400 select-none tracking-widest text-xs font-mono font-bold overflow-hidden truncate">
                      ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-slate-600 font-medium shrink-0">{tr("Name:", "Nome:")}</span>
                    <div className="flex-1 border-b border-slate-500 min-h-[19px] px-1 text-slate-900 font-semibold truncate">
                      {approval.checkedBy.name || ''}
                    </div>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-slate-600 font-medium shrink-0">{tr("Date:", "Data:")}</span>
                    <div className="w-36 border-b border-slate-500 min-h-[19px] px-1 text-slate-900 font-mono text-xs truncate">
                      {approval.checkedBy.date || ''}
                    </div>
                  </div>
                </div>
              </div>

              {/* Box 3: APPROVED BY */}
              <div className="rounded-lg border-2 border-[#cbd5e1] bg-white p-4 shadow-2xs space-y-2.5">
                <div className="font-extrabold text-[#0a192f] text-xs uppercase tracking-wider">
                  {tr("APPROVED BY", "APROVADO POR")}
                </div>
                <div className="space-y-2 text-xs text-slate-700">
                  <div className="flex items-center gap-2">
                    <span className="text-slate-600 font-medium shrink-0">{tr("Signature:", "Assinatura:")}</span>
                    <span className="text-slate-400 select-none tracking-widest text-xs font-mono font-bold overflow-hidden truncate">
                      ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪ ▪
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-slate-600 font-medium shrink-0">{tr("Name:", "Nome:")}</span>
                    <div className="flex-1 border-b border-slate-500 min-h-[19px] px-1 text-slate-900 font-semibold truncate">
                      {approval.approvedBy.name || ''}
                    </div>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-slate-600 font-medium shrink-0">{tr("Date:", "Data:")}</span>
                    <div className="w-36 border-b border-slate-500 min-h-[19px] px-1 text-slate-900 font-mono text-xs truncate">
                      {approval.approvedBy.date || ''}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SECTION 5: ENGINEERING NOTES & COMPLIANCE STATEMENTS */}
        {reportOptions.includeEngineeringNotes !== false && (
          <div className="p-6 bg-slate-50/40 text-xs text-slate-500 space-y-2">
            <span className="font-bold text-slate-700 block uppercase tracking-wider text-[11px]">
              Design Basis &amp; Compliance Notes:
            </span>
            <p className="leading-relaxed">
              {reportOptions.customNotes ||
                'All ductwork sizing computed via ASHRAE Equal Friction algorithm. Hydronic sizing based on Darcy-Weisbach / Colebrook-White formulations for closed-loop fluid systems (0°C - 100°C). Sheet metal gauge selection conforms to SMACNA HVAC Duct Construction Standards.'}
            </p>
            <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
              <span>EndyFlowCalc HVAC Engineering Suite · Engine Build 2026</span>
              <span>Compliant with ASHRAE Handbook &amp; Crane Technical Paper 410</span>
            </div>
          </div>
        )}
      </div>

      {/* =========================================================================
          REPORT OPTIONS & APPROVALS CONFIGURATION MODAL
      ========================================================================= */}
      {showReportConfigModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col border border-slate-200 my-auto">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/80 rounded-t-xl shrink-0">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Configure EndyFlowCalc Design Report
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Set project metadata, company logo, approval signatories, and section visibility.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowReportConfigModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div className="p-4 sm:p-6 overflow-y-auto space-y-6 text-xs">
              {/* 1. Company Logo Uploader */}
              <div className="space-y-2 bg-slate-50 p-4 rounded-lg border border-slate-200">
                <span className="font-bold text-slate-800 text-sm block">{tr("Company & Organization Logo", "Logotipo da empresa")}</span>
                <p className="text-slate-500 text-xs">
                  Upload your engineering firm or client logo. It will be printed on the top header of both the PDF report and live preview.
                </p>

                <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                  {settings.companyLogo ? (
                    <div className="flex items-center gap-3 bg-white p-2.5 rounded-lg border border-slate-200">
                      <img
                        src={settings.companyLogo}
                        alt="Current Logo"
                        className="h-10 max-w-[140px] object-contain"
                      />
                      <div className="space-y-1">
                        <span className="text-xs font-semibold text-emerald-700 block">{tr("Logo Active", "Logotipo ativo")}</span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="text-xs text-blue-600 hover:text-blue-800 underline font-medium cursor-pointer"
                          >
                            Change Logo
                          </button>
                          <span className="text-slate-300">|</span>
                          <button
                            type="button"
                            onClick={handleRemoveLogo}
                            className="text-xs text-rose-600 hover:text-rose-800 underline font-medium cursor-pointer"
                          >
                            Remove Logo
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-slate-100 border-2 border-dashed border-slate-300 rounded-lg text-slate-700 font-semibold cursor-pointer transition-colors"
                    >
                      <Upload className="w-4 h-4 text-slate-500" />
                      <span>{tr("Choose Logo File (PNG, JPG, SVG, WebP)", "Selecionar logotipo (PNG, JPG, SVG, WebP)")}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* 2. Project Information */}
              <div className="space-y-3">
                <span className="font-bold text-slate-800 text-sm block border-b border-slate-100 pb-1">
                  Project Information
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-slate-700 font-semibold block mb-1">{tr("Project Name", "Nome do projeto")}</label>
                    <input
                      type="text"
                      value={settings.projectName}
                      onChange={(e) => onUpdateSettings({ ...settings, projectName: e.target.value })}
                      placeholder="e.g. EndyFlow Central HVAC & Hydronic Plant"
                      className="w-full bg-slate-50 border border-slate-300 rounded-md px-2.5 py-1.5 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="text-slate-700 font-semibold block mb-1">{tr("Client / Owner Name", "Nome do cliente / proprietário")}</label>
                    <input
                      type="text"
                      value={settings.clientName || reportOptions.clientName || ''}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          clientName: e.target.value,
                          reportOptions: { ...reportOptions, clientName: e.target.value },
                        })
                      }
                      placeholder="e.g. Apex Commercial Developments"
                      className="w-full bg-slate-50 border border-slate-300 rounded-md px-2.5 py-1.5 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="text-slate-700 font-semibold block mb-1">{tr("Project / Job Number", "Número do projeto")}</label>
                    <input
                      type="text"
                      value={settings.projectNumber || reportOptions.projectNumber || ''}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          projectNumber: e.target.value,
                          reportOptions: { ...reportOptions, projectNumber: e.target.value },
                        })
                      }
                      placeholder="e.g. EFC-2026-HVAC-01"
                      className="w-full bg-slate-50 border border-slate-300 rounded-md px-2.5 py-1.5 font-mono focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="text-slate-700 font-semibold block mb-1">{tr("Revision / Status", "Revisão / situação")}</label>
                    <input
                      type="text"
                      value={settings.revision || reportOptions.revision || ''}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          revision: e.target.value,
                          reportOptions: { ...reportOptions, revision: e.target.value },
                        })
                      }
                      placeholder="e.g. Rev 01 (Issued for Construction)"
                      className="w-full bg-slate-50 border border-slate-300 rounded-md px-2.5 py-1.5 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>

              {/* 3. Section Flexibility (Schedules & BOQ Optional) */}
              <div className="space-y-3">
                <span className="font-bold text-slate-800 text-sm block border-b border-slate-100 pb-1">
                  Report Output Sections (Enable / Disable)
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="flex items-start gap-2.5 p-2.5 bg-slate-50 rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-100/60">
                    <input
                      type="checkbox"
                      checked={reportOptions.includeDuctSchedule}
                      onChange={() => handleToggleOption('includeDuctSchedule')}
                      className="mt-0.5 rounded text-blue-600 focus:ring-blue-500"
                    />
                    <div>
                      <span className="font-semibold text-slate-900 block">{tr("Ductwork Sizing Schedule", "Tabela de dimensionamento de dutos")}</span>
                      <span className="text-[11px] text-slate-500">Airflows, velocities, Pa/m, straight/fitting losses, gauges</span>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 p-2.5 bg-slate-50 rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-100/60">
                    <input
                      type="checkbox"
                      checked={reportOptions.includePipeSchedule}
                      onChange={() => handleToggleOption('includePipeSchedule')}
                      className="mt-0.5 rounded text-blue-600 focus:ring-blue-500"
                    />
                    <div>
                      <span className="font-semibold text-slate-900 block">{tr("Hydronic Piping Schedule", "Tabela de tubulações hidráulicas")}</span>
                      <span className="text-[11px] text-slate-500">Pipe sizes, velocities, Reynolds, head loss, friction factor</span>
                    </div>
                  </label>

                  <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 hover:bg-slate-100/60 transition-colors">
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={reportOptions.includeBoq}
                        onChange={() => handleToggleOption('includeBoq')}
                        className="mt-0.5 rounded text-blue-600 focus:ring-blue-500"
                      />
                      <div>
                        <span className="font-semibold text-slate-900 block">{tr("Bill of Quantities (BOQ)", "Lista de quantitativos (BOQ)")}</span>
                        <span className="text-[11px] text-slate-500">Item codes, takeoff quantities, and weight schedules</span>
                      </div>
                    </label>

                    {reportOptions.includeBoq && (
                      <div className="mt-2.5 pt-2 border-t border-slate-200/80 flex flex-wrap items-center gap-3 pl-6 text-xs">
                        <span className="text-[11px] font-semibold text-slate-700">{tr("Pricing:", "Preços:")}</span>
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="radio"
                            name="boqPricingSetting"
                            checked={reportOptions.includeBoqPricing !== false}
                            onChange={() =>
                              onUpdateSettings({
                                ...settings,
                                reportOptions: { ...reportOptions, includeBoqPricing: true },
                              })
                            }
                            className="text-blue-600 focus:ring-blue-500"
                          />
                          <span className="text-slate-800 font-medium">{tr("With Pricing", "Com preços")}</span>
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="radio"
                            name="boqPricingSetting"
                            checked={reportOptions.includeBoqPricing === false}
                            onChange={() =>
                              onUpdateSettings({
                                ...settings,
                                reportOptions: { ...reportOptions, includeBoqPricing: false },
                              })
                            }
                            className="text-blue-600 focus:ring-blue-500"
                          />
                          <span className="text-slate-800 font-medium">{tr("Without Pricing (Unpriced)", "Sem preços")}</span>
                        </label>
                      </div>
                    )}
                  </div>

                  <label className="flex items-start gap-2.5 p-2.5 bg-slate-50 rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-100/60">
                    <input
                      type="checkbox"
                      checked={reportOptions.includeApprovalBlock}
                      onChange={() => handleToggleOption('includeApprovalBlock')}
                      className="mt-0.5 rounded text-blue-600 focus:ring-blue-500"
                    />
                    <div>
                      <span className="font-semibold text-slate-900 block">{tr("Approval Sign-Off Block", "Quadro de aprovações")}</span>
                      <span className="text-[11px] text-slate-500">Prepared by, Checked by, and Approved by sections</span>
                    </div>
                  </label>
                </div>
              </div>

              {/* 4. Approval Signatory Details */}
              <div className="space-y-3">
                <span className="font-bold text-slate-800 text-sm block border-b border-slate-100 pb-1">
                  Approval
                </span>

                {/* Prepared By */}
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-2">
                  <div className="font-bold text-slate-800 text-xs text-blue-700">{tr("1. PREPARED BY", "1. ELABORADO POR")}</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <label className="text-slate-600 block mb-0.5 text-[11px]">{tr("Full Name & Credentials", "Nome completo e credenciais")}</label>
                      <input
                        type="text"
                        value={approval.preparedBy.name}
                        onChange={(e) => handleUpdateSignatory('preparedBy', 'name', e.target.value)}
                        placeholder="Full name & credentials"
                        className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-slate-600 block mb-0.5 text-[11px]">{tr("Job Title / Designation", "Cargo / função")}</label>
                      <input
                        type="text"
                        value={approval.preparedBy.title}
                        onChange={(e) => handleUpdateSignatory('preparedBy', 'title', e.target.value)}
                        placeholder="Job title / designation"
                        className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-slate-600 block mb-0.5 text-[11px]">{tr("Date", "Data")}</label>
                      <input
                        type="date"
                        value={approval.preparedBy.date}
                        onChange={(e) => handleUpdateSignatory('preparedBy', 'date', e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs font-mono"
                      />
                    </div>
                  </div>
                </div>

                {/* Checked By */}
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-2">
                  <div className="font-bold text-slate-800 text-xs text-indigo-700">{tr("2. CHECKED BY", "2. VERIFICADO POR")}</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <label className="text-slate-600 block mb-0.5 text-[11px]">{tr("Full Name & Credentials", "Nome completo e credenciais")}</label>
                      <input
                        type="text"
                        value={approval.checkedBy.name}
                        onChange={(e) => handleUpdateSignatory('checkedBy', 'name', e.target.value)}
                        placeholder="Full name & credentials"
                        className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-slate-600 block mb-0.5 text-[11px]">{tr("Job Title / Designation", "Cargo / função")}</label>
                      <input
                        type="text"
                        value={approval.checkedBy.title}
                        onChange={(e) => handleUpdateSignatory('checkedBy', 'title', e.target.value)}
                        placeholder="Job title / designation"
                        className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-slate-600 block mb-0.5 text-[11px]">{tr("Date", "Data")}</label>
                      <input
                        type="date"
                        value={approval.checkedBy.date}
                        onChange={(e) => handleUpdateSignatory('checkedBy', 'date', e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs font-mono"
                      />
                    </div>
                  </div>
                </div>

                {/* Approved By */}
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-2">
                  <div className="font-bold text-slate-800 text-xs text-purple-700">{tr("3. APPROVED BY", "3. APROVADO POR")}</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <label className="text-slate-600 block mb-0.5 text-[11px]">{tr("Full Name & Credentials", "Nome completo e credenciais")}</label>
                      <input
                        type="text"
                        value={approval.approvedBy.name}
                        onChange={(e) => handleUpdateSignatory('approvedBy', 'name', e.target.value)}
                        placeholder="Full name & credentials"
                        className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-slate-600 block mb-0.5 text-[11px]">{tr("Job Title / Designation", "Cargo / função")}</label>
                      <input
                        type="text"
                        value={approval.approvedBy.title}
                        onChange={(e) => handleUpdateSignatory('approvedBy', 'title', e.target.value)}
                        placeholder="Job title / designation"
                        className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-slate-600 block mb-0.5 text-[11px]">{tr("Date", "Data")}</label>
                      <input
                        type="date"
                        value={approval.approvedBy.date}
                        onChange={(e) => handleUpdateSignatory('approvedBy', 'date', e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs font-mono"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* 5. Custom Engineering Remarks */}
              <div className="space-y-2">
                <span className="font-bold text-slate-800 text-sm block border-b border-slate-100 pb-1">
                  Custom Engineering Notes &amp; Disclaimers
                </span>
                <textarea
                  rows={3}
                  value={reportOptions.customNotes || ''}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      reportOptions: { ...reportOptions, customNotes: e.target.value },
                    })
                  }
                  placeholder="Enter custom remarks, design assumptions, site elevation, or contractor directives..."
                  className="w-full bg-slate-50 border border-slate-300 rounded-md p-2.5 text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-100 flex items-center justify-between bg-slate-50 rounded-b-xl shrink-0">
              <button
                type="button"
                onClick={() => {
                  onUpdateSettings({
                    ...settings,
                    approval: DEFAULT_APPROVAL_BLOCK,
                    reportOptions: DEFAULT_REPORT_OPTIONS,
                  });
                }}
                className="flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 font-medium cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{tr("Reset to Defaults", "Restaurar padrões")}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowReportConfigModal(false)}
                className="px-5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors shadow-xs cursor-pointer"
              >
                Apply &amp; Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Unit Rate Settings Modal */}
      {showCostSettingsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-5 space-y-4 border border-slate-200">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">{tr("Configure BOQ Unit Cost Rates", "Configurar custos unitários")}</h3>
              <button
                type="button"
                onClick={() => setShowCostSettingsModal(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-slate-700 font-medium block mb-1">{tr("Currency Symbol", "Símbolo da moeda")}</label>
                <input
                  type="text"
                  value={settings.currencySymbol}
                  onChange={(e) => onUpdateSettings({ ...settings, currencySymbol: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 font-mono"
                />
              </div>

              <div>
                <label className="text-slate-700 font-medium block mb-1">
                  Galvanized Steel Sheet Metal Rate ({settings.currencySymbol}/kg)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={settings.ductSteelCostPerKg}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      ductSteelCostPerKg: parseFloat(e.target.value) || 4.5,
                    })
                  }
                  className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 font-mono"
                />
                <span className="text-[11px] text-slate-400">Includes SMACNA fabrication allowance</span>
              </div>

              <div>
                <label className="text-slate-700 font-medium block mb-1">
                  Duct Insulation Rate ({settings.currencySymbol}/m²)
                </label>
                <input
                  type="number"
                  step="1"
                  value={settings.ductInsulationCostPerM2}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      ductInsulationCostPerM2: parseFloat(e.target.value) || 12,
                    })
                  }
                  className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 font-mono"
                />
              </div>

              <div>
                <label className="text-slate-700 font-medium block mb-1">
                  Installation &amp; Erection Labor ({settings.currencySymbol}/m²)
                </label>
                <input
                  type="number"
                  step="1"
                  value={settings.ductLaborCostPerM2}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      ductLaborCostPerM2: parseFloat(e.target.value) || 15,
                    })
                  }
                  className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 font-mono"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setShowCostSettingsModal(false)}
                className="px-4 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Save &amp; Apply Rates
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
};
