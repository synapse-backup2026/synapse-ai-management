import {
 Activity, Aperture, Atom, Binary, BookOpen, Boxes, BrainCircuit, Calculator,
 ChartBar, ChartLine, ChartScatter, CircleDot, ClipboardCheck, ClipboardList, Database,
 Dna, Droplet, FileSearch, FileText, Fingerprint, FlaskConical, Focus, GitBranch, Grid3X3,
 Image, Layers, Lightbulb, ListChecks, Maximize, Microscope, Network, NotebookPen,
 PanelTop, Scan, Search, Settings, Shapes, Sigma, SlidersHorizontal, Sparkles,
 Target, TestTubes, Timer, Waypoints, Workflow,
} from 'lucide-react';

const glyphs = {
 Activity, Aperture, Atom, Binary, BookOpen, Boxes, BrainCircuit, Calculator,
 ChartBar, ChartLine, ChartScatter, CircleDot, ClipboardCheck, ClipboardList, Database,
 Dna, Droplet, FileSearch, FileText, Fingerprint, FlaskConical, Focus, GitBranch, Grid3X3,
 Image, Layers, Lightbulb, ListChecks, Maximize, Microscope, Network, NotebookPen,
 PanelTop, Scan, Search, Settings, Shapes, Sigma, SlidersHorizontal, Sparkles,
 Target, TestTubes, Timer, Waypoints, Workflow,
};

type Glyph = keyof typeof glyphs;
const groupIcons: Record<string, Glyph> = {
 'life-sciences':'Microscope', data:'ChartScatter', research:'FlaskConical',
 publications:'BookOpen', discovery:'Sparkles',
};
const categoryIcons: Record<string, Glyph> = {
 pathology:'Scan', genetics:'Dna', culture:'CircleDot', structure:'Atom',
 biostatistics:'Sigma', imaging:'Image', instruments:'Activity', cytometry:'Focus',
 visualization:'ChartBar', design:'Workflow', calculators:'Calculator',
 'virtual-lab':'TestTubes', quality:'ClipboardCheck', literature:'FileSearch',
 reviewing:'NotebookPen', evidence:'GitBranch', illustration:'Layers',
 assistant:'BrainCircuit', discovery:'Lightbulb', 'think-tank':'Network', personal:'ClipboardList',
};
const toolIcons: Record<string, Glyph[]> = {
 pathology:['Layers','Fingerprint','Droplet','Scan','ChartBar','CircleDot','Grid3X3','Shapes','Waypoints','Image'],
 genetics:['TestTubes','ChartLine','Calculator','Activity','ChartBar','Search','Binary','Dna','GitBranch','FileText','CircleDot','Layers'],
 culture:['Grid3X3','Shapes','CircleDot','ChartLine','Timer','Droplet','Activity','Waypoints','Maximize','ListChecks','GitBranch','Aperture'],
 structure:['Atom','Search','Network','Target','Shapes','Workflow','Database','Layers'],
 biostatistics:['ChartBar','Grid3X3','Layers','ChartScatter','GitBranch','Waypoints','Timer','ChartLine','Target','ListChecks','Boxes','Sigma'],
 imaging:['Shapes','CircleDot','Image','Sparkles','Layers','SlidersHorizontal','Focus','Aperture','Boxes','NotebookPen','Timer'],
 instruments:['Activity','ChartScatter','Scan','Layers','Atom','Maximize','ChartLine','Aperture','CircleDot','Binary','Timer','Droplet','FlaskConical','TestTubes','Database','Settings'],
 cytometry:['FileSearch','Focus','SlidersHorizontal','Activity','Grid3X3','CircleDot','Timer','Layers','ChartScatter'],
 visualization:['ChartBar','ChartScatter','Boxes','Shapes','Grid3X3','Activity','Atom','ChartLine','PanelTop','FileText'],
 design:['Workflow','Calculator','Target','Grid3X3','ChartLine','Binary','Scan','Boxes','ClipboardList','GitBranch'],
 calculators:['FlaskConical','Droplet','Sigma','TestTubes','Layers','Grid3X3','Atom','SlidersHorizontal','Calculator','Dna','CircleDot','Binary'],
 'virtual-lab':['BookOpen','ClipboardList','TestTubes','Search','ClipboardCheck','ListChecks','Activity','Microscope'],
 quality:['Database','Image','ChartScatter','Grid3X3','Workflow','Target','Layers','ClipboardCheck','BookOpen','FileText'],
 literature:['Search','Lightbulb','Waypoints','ChartBar','Network','Layers','FileText','NotebookPen','Database'],
 reviewing:['BrainCircuit','FileSearch','ClipboardList','BookOpen','NotebookPen','ListChecks','Search','FileText','Binary'],
 evidence:['BookOpen','GitBranch','FileSearch','ClipboardList','Database','Target','ListChecks','ChartBar','ChartScatter'],
 illustration:['Layers','NotebookPen','GitBranch','CircleDot','PanelTop','Image','Workflow','ChartBar'],
 assistant:['ClipboardCheck','FileText'],
 discovery:['Lightbulb','BrainCircuit','Search'],
 'think-tank':['Waypoints','Network'],
 personal:['Workflow'],
};

export function AiIcon({id, kind, index}:{
 id: string; kind: 'group'|'category'|'tool'; index?: number;
}) {
 const glyph = kind === 'tool' ? toolIcons[id]?.[index ?? 0]
  : kind === 'group' ? groupIcons[id] : categoryIcons[id];
 const Icon = glyphs[glyph] ?? Sparkles;
 return <Icon size={20} strokeWidth={1.7} aria-hidden="true"/>;
}

export function AiMark() {
 return <Sparkles size={20} aria-hidden="true"/>;
}
