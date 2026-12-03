import data from './synapse-ai-data.json';

const abbreviations: Record<string, string> = {
 'H&E Analysis':'Hematoxylin Eosin هماتوکسیلین ائوزین',
 'IHC Analysis':'Immunohistochemistry ایمونوهیستوشیمی',
 'PCR Analysis':'Polymerase Chain Reaction واکنش زنجیره‌ای پلیمراز',
 'qPCR Analysis':'Quantitative Polymerase Chain Reaction Real-time PCR',
 'ΔΔCt':'delta delta Ct relative quantification',
 BLAST:'Basic Local Alignment Search Tool', 'RNA-Seq':'RNA sequencing',
 'MTT Analysis':'tetrazolium assay', IC50:'half maximal inhibitory concentration',
 'One-way ANOVA':'Analysis of Variance تحلیل واریانس',
 'Two-way ANOVA':'Analysis of Variance تحلیل واریانس',
 'ROC Curve':'Receiver Operating Characteristic',
 PCA:'Principal Component Analysis تحلیل مؤلفه اصلی',
 'ROI Analysis':'Region of Interest', FTIR:'Fourier Transform Infrared Spectroscopy',
 XRD:'X-Ray Diffraction پراش پرتو ایکس', SEM:'Scanning Electron Microscopy',
 TEM:'Transmission Electron Microscopy', 'EDS / EDX':'Energy Dispersive X-ray Spectroscopy',
 AFM:'Atomic Force Microscopy', 'UV-Vis':'Ultraviolet Visible Spectroscopy',
 DLS:'Dynamic Light Scattering', TGA:'Thermogravimetric Analysis',
 DSC:'Differential Scanning Calorimetry', HPLC:'High Performance Liquid Chromatography',
 'GC-MS':'Gas Chromatography Mass Spectrometry', 'LC-MS':'Liquid Chromatography Mass Spectrometry',
 'FCS Viewer':'Flow Cytometry Standard', 'MFI Analysis':'Mean Median Fluorescence Intensity',
 DoE:'Design of Experiments', RSM:'Response Surface Methodology',
 'SOP Manager':'Standard Operating Procedure',
 'PRISMA Flowchart':'Preferred Reporting Items for Systematic Reviews and Meta-Analyses',
 'PICO Builder':'Population Intervention Comparison Outcome',
};

export const aiGroups = data.map(group => ({
 ...group,
 categories: group.categories.map(category => ({
  ...category,
  tools: category.tools.map(([name, description]) => ({
   id: name.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, ''),
   name, description, keywords: abbreviations[name] ?? '',
   status: 'catalog' as const,
  })),
 })),
}));

export type AiCategory = typeof aiGroups[number]['categories'][number];
export type AiSelection = { group?: typeof aiGroups[number]; category?: AiCategory };

export function aiSelection(section?: string): AiSelection | undefined {
 if (section === 'synapse-ai') return {};
 for (const group of aiGroups) {
  if (section === 'synapse-ai-group-' + group.id) return {group};
  const category = group.categories.find(item => section === 'synapse-ai-' + item.id);
  if (category) return {group, category};
 }
}

export const aiHome = '/researcher/account?section=synapse-ai';
export const aiGroupHref = (id: string) => aiHome + '-group-' + id;
export const aiCategoryHref = (id: string, tool?: string) =>
 aiHome + '-' + id + (tool ? '#tool-' + encodeURIComponent(tool) : '');
export const aiCategoryCount = aiGroups.flatMap(group => group.categories).length;
export const aiToolCount = new Set(aiGroups.flatMap(group =>
 group.categories.flatMap(category => category.tools.map(tool => tool.id)))).size;
