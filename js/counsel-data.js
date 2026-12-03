// Counselling content: what each drug's side effects are, in three tiers.
// common: frequent, expected; serious: potentially life-threatening; rare: uncommon but significant.
// Shared wording comes from T, so an effect caused by several drugs in a regimen is said once.

export const T = {
  // Blood and infection
  myelo: 'myelosuppression',
  fn: 'febrile neutropenia / neutropenic sepsis',
  thrombo: 'thrombocytopenia with bleeding risk',
  anaemia: 'anaemia (may require transfusion)',
  // Gut
  nv: 'nausea and vomiting',
  diarrhoea: 'diarrhoea',
  severeDiarrhoea: 'severe diarrhoea (dehydration / AKI)',
  mucositis: 'mucositis',
  constipation: 'constipation',
  appetite: 'reduced appetite',
  taste: 'dysgeusia',
  // General
  fatigue: 'fatigue',
  alopecia: 'alopecia',
  hsr: 'infusion/hypersensitivity reactions (including anaphylaxis)',
  extravasation: 'extravasation injury',
  // Skin
  hfs: 'hand–foot syndrome',
  rash: 'rash/pruritus',
  egfrSkin: 'acneiform rash, dry skin and paronychia',
  nails: 'nail changes',
  scar: 'severe cutaneous adverse reactions (including SJS/TEN)',
  // Nerves
  neuropathy: 'peripheral neuropathy (may be permanent)',
  // Lung and heart
  pneumonitis: 'pneumonitis',
  cardiomyopathy: 'cardiomyopathy / heart failure',
  lvef: 'reduced LVEF / heart failure',
  qt: 'QT prolongation / arrhythmia',
  vasospasm: 'coronary vasospasm (including MI)',
  vte: 'venous thromboembolism',
  ate: 'arterial thromboembolism (MI, stroke)',
  // Kidney, liver, metabolic
  aki: 'acute kidney injury',
  liver: 'transaminitis',
  hepatotox: 'severe hepatotoxicity',
  hyperglycaemia: 'hyperglycaemia',
  // Other
  pres: 'posterior reversible encephalopathy syndrome (PRES)',
  secondary: 'secondary leukaemia / MDS',
  hus: 'haemolytic uraemic syndrome',
  onj: 'osteonecrosis of the jaw',
  bone: 'osteoporosis / fracture risk',
  hotFlush: 'hot flushes',
  arthralgia: 'arthralgia/myalgia',
  hypertension: 'hypertension',
  bleeding: 'bleeding',
  perforation: 'GI perforation',
  wound: 'impaired wound healing',
  proteinuria: 'proteinuria',
  oedema: 'fluid retention/oedema',
  hypothyroid: 'hypothyroidism',
  // Immunotherapy
  ioCommon: 'immune-related thyroid dysfunction',
  ioSerious: 'immune-related organ toxicities (colitis, pneumonitis, hepatitis, nephritis, endocrinopathies including T1DM)',
  ioRare: 'immune-related cardiac/neurological toxicities (myocarditis, myositis, myasthenia, encephalitis)',
  // Bispecific T-cell engagers
  crs: 'cytokine release syndrome',
  icans: 'ICANS',
};

const CHEMO = { common: [T.myelo, T.fatigue], serious: [T.fn] };
const FP = {
  common: [T.diarrhoea, T.mucositis, T.nv, T.fatigue],
  serious: [T.severeDiarrhoea, T.fn, T.vasospasm],
  rare: ['severe/fatal toxicity with DPD deficiency'],
};
const IO = {
  common: [T.fatigue, T.rash, T.diarrhoea, T.ioCommon],
  serious: [T.ioSerious],
  rare: [T.ioRare, T.hsr],
};
const CTLA4 = { ...IO };
const VEGF_AB = {
  common: [T.hypertension, T.proteinuria, 'epistaxis'],
  serious: [T.perforation, T.bleeding, T.ate],
  rare: [T.wound, T.pres, 'fistula', T.vte],
};
const VEGF_TKI = {
  common: [T.hypertension, T.diarrhoea, T.fatigue, T.hfs, T.hypothyroid, T.mucositis, T.taste],
  serious: [T.bleeding, T.ate, T.perforation, T.hepatotox],
  rare: [T.lvef, T.qt, T.pres, T.wound, T.proteinuria],
};
const EGFR_AB = {
  common: [T.egfrSkin, 'hypomagnesaemia', T.diarrhoea, T.fatigue],
  serious: ['severe skin reactions'],
  rare: [T.pneumonitis, 'keratitis'],
};
const CDK46 = {
  common: [T.myelo, T.fatigue, T.nv],
  serious: [],
  rare: [T.pneumonitis, T.vte],
};
const AI = {
  common: [T.hotFlush, T.arthralgia, T.fatigue],
  serious: [T.bone],
  rare: ['dyslipidaemia'],
};
const ADT = {
  common: [T.hotFlush, T.fatigue, 'reduced libido / erectile dysfunction', 'weight gain'],
  serious: [T.bone, 'cardiovascular events'],
  rare: ['mood changes'],
};
const BRAF_MEK = {
  common: ['pyrexia', T.fatigue, T.rash, T.nv, T.diarrhoea, T.arthralgia],
  serious: ['severe pyrexia (hypotension / dehydration)', T.bleeding, T.lvef],
  rare: ['serous retinopathy / retinal vein occlusion', 'uveitis', 'cutaneous malignancies'],
};
const SSA = {
  common: ['diarrhoea/steatorrhoea', 'abdominal pain', 'injection-site reactions', 'cholelithiasis'],
  serious: [],
  rare: [T.hyperglycaemia, 'bradycardia', 'pancreatitis'],
};
const GCSF = { common: ['bone pain'], serious: [], rare: ['splenic rupture'] };
const NONE = { common: [], serious: [], rare: [] };

// name: as written in the note; cls: shown in the drug picker
export const DRUGS = {
  'abemaciclib': { name: 'abemaciclib', cls: 'CDK4/6 inhibitor', ...CDK46, common: [T.diarrhoea, T.myelo, T.fatigue, T.nv], serious: [T.severeDiarrhoea], rare: [T.pneumonitis, T.vte, T.hepatotox] },
  'abiraterone': { name: 'abiraterone', cls: 'Androgen synthesis inhibitor', common: [T.hypertension, 'hypokalaemia', T.oedema, T.fatigue], serious: [T.hepatotox, 'heart failure'], rare: ['adrenal insufficiency on abrupt cessation'] },
  'aflibercept': { name: 'aflibercept', cls: 'Anti-VEGF fusion protein', ...VEGF_AB, common: [...VEGF_AB.common, 'dysphonia'] },
  'alectinib': { name: 'alectinib', cls: 'ALK tyrosine kinase inhibitor', common: [T.fatigue, T.constipation, T.oedema, 'myalgia', T.liver], serious: [T.hepatotox, T.pneumonitis], rare: ['bradycardia', T.aki, 'haemolytic anaemia'] },
  'alpelisib': { name: 'alpelisib', cls: 'PI3Kα inhibitor', common: [T.hyperglycaemia, T.rash, T.diarrhoea, T.nv, T.fatigue], serious: ['diabetic ketoacidosis', T.scar, T.pneumonitis], rare: [T.onj] },
  'amivantamab': { name: 'amivantamab', cls: 'EGFR–MET bispecific antibody', common: [T.egfrSkin, T.hsr, 'hypoalbuminaemia/oedema', T.mucositis], serious: [T.vte, 'severe skin reactions'], rare: [T.pneumonitis, 'keratitis'] },
  'anastrozole': { name: 'anastrozole', cls: 'Aromatase inhibitor', ...AI },
  'apalutamide': { name: 'apalutamide', cls: 'Androgen receptor inhibitor', common: [T.fatigue, T.rash, T.hotFlush, T.hypertension, T.hypothyroid, 'falls/fractures'], serious: ['seizures', T.scar], rare: ['ischaemic heart disease'] },
  'atezolizumab': { name: 'atezolizumab', cls: 'Anti-PD-L1 antibody', ...IO },
  'avelumab': { name: 'avelumab', cls: 'Anti-PD-L1 antibody', ...IO },
  'axitinib': { name: 'axitinib', cls: 'VEGFR tyrosine kinase inhibitor', ...VEGF_TKI },
  'belzutifan': { name: 'belzutifan', cls: 'HIF-2α inhibitor', common: [T.anaemia, T.fatigue, T.nv], serious: ['hypoxia'], rare: [] },
  'bevacizumab': { name: 'bevacizumab', cls: 'Anti-VEGF antibody', ...VEGF_AB },
  'binimetinib': { name: 'binimetinib', cls: 'MEK inhibitor', ...BRAF_MEK },
  'bleomycin': { name: 'bleomycin', cls: 'Antitumour antibiotic', common: ['pyrexia/rigors', 'skin hyperpigmentation/thickening', T.mucositis], serious: ['pneumonitis / pulmonary fibrosis'], rare: ['oxygen-induced lung injury (lifelong risk)', T.hsr] },
  'brigatinib': { name: 'brigatinib', cls: 'ALK tyrosine kinase inhibitor', common: [T.diarrhoea, T.fatigue, T.nv, T.hypertension, 'raised CK/myalgia'], serious: ['early-onset pneumonitis'], rare: ['bradycardia', 'visual disturbance', T.hyperglycaemia] },
  'cabazitaxel': { name: 'cabazitaxel', cls: 'Taxane', common: [T.myelo, T.diarrhoea, T.fatigue, T.nv], serious: [T.fn, T.severeDiarrhoea], rare: [T.hsr, T.aki] },
  'cabozantinib': { name: 'cabozantinib', cls: 'Multikinase inhibitor', ...VEGF_TKI, rare: [...VEGF_TKI.rare, T.onj] },
  'calcium folinate': { name: 'leucovorin', cls: 'Folate (modulates 5-FU)', ...NONE, supportive: true },
  'calcium folinate (leucovorin)': { name: 'leucovorin', cls: 'Folate (modulates 5-FU)', ...NONE, supportive: true },
  'capecitabine': { name: 'capecitabine', cls: 'Fluoropyrimidine (oral)', fp: true, ...FP, common: [T.hfs, ...FP.common] },
  'capivasertib': { name: 'capivasertib', cls: 'AKT inhibitor', common: [T.hyperglycaemia, T.diarrhoea, T.rash, T.nv], serious: ['diabetic ketoacidosis', T.scar], rare: [] },
  'carboplatin': { name: 'carboplatin', cls: 'Platinum', common: [T.myelo, T.nv, T.fatigue], serious: [T.fn, T.thrombo, T.hsr], rare: [T.neuropathy, T.aki] },
  'cemiplimab': { name: 'cemiplimab', cls: 'Anti-PD-1 antibody', ...IO },
  'cetuximab': { name: 'cetuximab', cls: 'Anti-EGFR antibody', ...EGFR_AB, serious: [T.hsr, 'severe skin reactions'] },
  'cisplatin': { name: 'cisplatin', cls: 'Platinum', common: [T.nv, T.myelo, T.fatigue, 'ototoxicity (hearing loss/tinnitus)', 'electrolyte derangements (hypomagnesaemia, hypokalaemia)', T.neuropathy], serious: [T.aki, T.fn], rare: [T.vte, T.ate, T.hsr] },
  'cyclophosphamide': { name: 'cyclophosphamide', cls: 'Alkylating agent', ...CHEMO, common: [T.myelo, T.nv, T.alopecia, T.fatigue], rare: ['haemorrhagic cystitis', T.secondary] },
  'dabrafenib': { name: 'dabrafenib', cls: 'BRAF inhibitor', ...BRAF_MEK },
  'dactinomycin': { name: 'dactinomycin', cls: 'Antitumour antibiotic', ...CHEMO, common: [T.myelo, T.nv, T.mucositis, T.alopecia, T.fatigue], rare: [T.extravasation, 'sinusoidal obstruction syndrome'] },
  'darolutamide': { name: 'darolutamide', cls: 'Androgen receptor inhibitor', common: [T.fatigue], serious: [], rare: [T.rash, 'falls/fractures'] },
  'degarelix': { name: 'degarelix', cls: 'GnRH antagonist', ...ADT, common: [...ADT.common, 'injection-site reactions'] },
  'denosumab': { name: 'denosumab', cls: 'Anti-RANKL antibody', common: ['hypocalcaemia', T.arthralgia], serious: [T.onj], rare: ['atypical femoral fracture', 'rebound vertebral fractures on cessation'] },
  'docetaxel': { name: 'docetaxel', cls: 'Taxane', ...CHEMO, common: [T.myelo, T.alopecia, T.fatigue, T.oedema, T.nails, T.mucositis, T.neuropathy, T.diarrhoea], serious: [T.fn, T.hsr], rare: [T.pneumonitis, 'lacrimal duct stenosis (epiphora)', 'colitis'] },
  'dostarlimab': { name: 'dostarlimab', cls: 'Anti-PD-1 antibody', ...IO },
  'doxorubicin': { name: 'doxorubicin', cls: 'Anthracycline', common: [T.myelo, T.nv, T.alopecia, T.mucositis, T.fatigue, 'red urine discolouration (1–2 days)'], serious: [T.fn, T.extravasation], rare: ['cumulative cardiotoxicity / heart failure', T.secondary] },
  'doxorubicin pegylated liposomal': { name: 'pegylated liposomal doxorubicin', cls: 'Anthracycline (liposomal)', common: [T.hfs, T.mucositis, T.myelo, T.fatigue], serious: [T.hsr, T.fn], rare: [T.cardiomyopathy] },
  'pegylated liposomal doxorubicin': { name: 'pegylated liposomal doxorubicin', cls: 'Anthracycline (liposomal)', common: [T.hfs, T.mucositis, T.myelo, T.fatigue], serious: [T.hsr, T.fn], rare: [T.cardiomyopathy] },
  'durvalumab': { name: 'durvalumab', cls: 'Anti-PD-L1 antibody', ...IO },
  'elacestrant': { name: 'elacestrant', cls: 'Oestrogen receptor degrader', common: [T.nv, T.fatigue, T.arthralgia, 'dyslipidaemia', T.hotFlush], serious: [], rare: [T.liver] },
  'encorafenib': { name: 'encorafenib', cls: 'BRAF inhibitor', ...BRAF_MEK, common: [...BRAF_MEK.common, 'hyperkeratosis/papillomas'] },
  'enfortumab vedotin': { name: 'enfortumab vedotin', cls: 'Anti-nectin-4 antibody–drug conjugate', common: [T.rash, T.neuropathy, T.alopecia, T.fatigue, T.taste, 'dry eyes'], serious: [T.scar, 'hyperglycaemia (including DKA)'], rare: [T.pneumonitis, T.extravasation] },
  'enzalutamide': { name: 'enzalutamide', cls: 'Androgen receptor inhibitor', common: [T.fatigue, T.hotFlush, T.hypertension, 'falls/fractures'], serious: ['seizures'], rare: [T.pres] },
  'epirubicin': { name: 'epirubicin', cls: 'Anthracycline', common: [T.myelo, T.nv, T.alopecia, T.mucositis, T.fatigue, 'red urine discolouration (1–2 days)'], serious: [T.fn, T.extravasation], rare: ['cumulative cardiotoxicity / heart failure', T.secondary] },
  'eribulin mesilate': { name: 'eribulin', cls: 'Microtubule inhibitor', ...CHEMO, common: [T.myelo, T.fatigue, T.alopecia, T.neuropathy, T.nv], rare: [T.qt] },
  'etoposide': { name: 'etoposide', cls: 'Topoisomerase II inhibitor', ...CHEMO, common: [T.myelo, T.alopecia, T.nv, T.fatigue], rare: [T.hsr, T.secondary] },
  'everolimus': { name: 'everolimus', cls: 'mTOR inhibitor', common: [T.mucositis, T.rash, T.fatigue, T.diarrhoea, T.hyperglycaemia, 'dyslipidaemia'], serious: [T.pneumonitis, 'infections'], rare: [T.aki] },
  'exemestane': { name: 'exemestane', cls: 'Aromatase inhibitor', ...AI },
  'filgrastim': { name: 'filgrastim', cls: 'G-CSF', ...GCSF, supportive: true },
  'fluorouracil': { name: '5-FU', cls: 'Fluoropyrimidine', fp: true, ...FP, common: [...FP.common, T.myelo, T.hfs], rare: [...FP.rare, 'hyperammonaemic encephalopathy', 'central line infection/thrombosis'] },
  'fruquintinib': { name: 'fruquintinib', cls: 'VEGFR tyrosine kinase inhibitor', ...VEGF_TKI, common: [T.hypertension, T.hfs, T.proteinuria, 'dysphonia', T.fatigue, T.diarrhoea] },
  'fulvestrant': { name: 'fulvestrant', cls: 'Oestrogen receptor degrader', common: ['injection-site pain', T.hotFlush, T.arthralgia], serious: [], rare: [T.liver, T.hsr] },
  'gemcitabine': { name: 'gemcitabine', cls: 'Antimetabolite', ...CHEMO, common: [T.myelo, T.fatigue, 'flu-like symptoms', T.nv, T.rash, T.liver, T.oedema], rare: [T.pneumonitis, T.hus, 'capillary leak syndrome', T.pres] },
  'goserelin': { name: 'goserelin', cls: 'GnRH agonist', ...ADT, rare: [...ADT.rare, 'initial tumour flare'] },
  'ifosfamide': { name: 'ifosfamide', cls: 'Alkylating agent', common: [T.myelo, T.nv, T.alopecia, T.fatigue], serious: [T.fn, 'encephalopathy (confusion/drowsiness)', 'haemorrhagic cystitis', 'renal tubular toxicity'], rare: [T.secondary, 'cardiotoxicity'] },
  'imatinib': { name: 'imatinib', cls: 'Tyrosine kinase inhibitor', common: ['periorbital/peripheral oedema', T.nv, 'muscle cramps', T.diarrhoea, T.fatigue, T.rash], serious: ['pleural/pericardial effusion', 'GI bleeding'], rare: [T.hepatotox, 'heart failure'] },
  'ipilimumab': { name: 'ipilimumab', cls: 'Anti-CTLA-4 antibody', ...CTLA4 },
  'irinotecan': { name: 'irinotecan', cls: 'Topoisomerase I inhibitor', common: [T.diarrhoea, 'early cholinergic symptoms', T.nv, T.alopecia, T.myelo, T.fatigue], serious: [T.severeDiarrhoea, T.fn], rare: [T.pneumonitis] },
  'irinotecan nanoliposomal': { name: 'liposomal irinotecan', cls: 'Topoisomerase I inhibitor (liposomal)', common: [T.diarrhoea, T.nv, T.myelo, T.fatigue, T.appetite], serious: [T.severeDiarrhoea, T.fn], rare: [T.pneumonitis, T.hsr] },
  'lanreotide': { name: 'lanreotide', cls: 'Somatostatin analogue', ...SSA },
  'lazertinib': { name: 'lazertinib', cls: 'EGFR tyrosine kinase inhibitor', common: [T.rash, 'dry skin', 'paronychia', T.diarrhoea, T.mucositis, 'paraesthesia'], serious: [T.vte, T.pneumonitis], rare: [T.qt, 'keratitis'] },
  'lenvatinib': { name: 'lenvatinib', cls: 'Multikinase inhibitor', ...VEGF_TKI },
  'letrozole': { name: 'letrozole', cls: 'Aromatase inhibitor', ...AI },
  'leuprorelin': { name: 'leuprorelin', cls: 'GnRH agonist', ...ADT, rare: [...ADT.rare, 'initial tumour flare'] },
  'lomustine': { name: 'lomustine', cls: 'Alkylating agent (oral)', common: ['delayed myelosuppression (nadir 4–6 weeks)', T.nv, T.fatigue], serious: [T.fn, T.thrombo], rare: ['pulmonary fibrosis', T.secondary] },
  'lorlatinib': { name: 'lorlatinib', cls: 'ALK/ROS1 tyrosine kinase inhibitor', common: ['hyperlipidaemia', T.oedema, 'weight gain', T.neuropathy, 'cognitive/mood effects'], serious: [T.pneumonitis], rare: ['AV block', T.hypertension, T.hyperglycaemia] },
  'lurbinectedin': { name: 'lurbinectedin', cls: 'Alkylating agent', ...CHEMO, common: [T.myelo, T.fatigue, T.nv], rare: [T.hepatotox, T.extravasation] },
  'mesna': { name: 'mesna', cls: 'Bladder protectant', ...NONE, supportive: true },
  'methotrexate': { name: 'methotrexate', cls: 'Antifolate', common: [T.mucositis, T.myelo, T.nv, T.liver], serious: [T.aki, T.fn], rare: [T.pneumonitis] },
  'mirvetuximab soravtansine': { name: 'mirvetuximab soravtansine', cls: 'Anti-FRα antibody–drug conjugate', common: ['ocular toxicity / keratopathy (blurred vision, dry eyes)', T.neuropathy, T.nv, T.fatigue, T.diarrhoea], serious: ['severe corneal toxicity'], rare: [T.pneumonitis] },
  'mitomycin': { name: 'mitomycin', cls: 'Antitumour antibiotic', ...CHEMO, common: ['delayed myelosuppression', T.nv, T.fatigue], rare: [T.hus, T.pneumonitis, T.extravasation] },
  'nab-paclitaxel': { name: 'nab-paclitaxel', cls: 'Taxane', ...CHEMO, common: [T.alopecia, T.neuropathy, T.myelo, T.fatigue, T.nv], rare: [T.pneumonitis] },
  'niraparib': { name: 'niraparib', cls: 'PARP inhibitor', common: [T.anaemia, 'thrombocytopenia', T.nv, T.fatigue, T.hypertension], serious: ['severe cytopenias'], rare: [T.secondary, T.pres] },
  'nivolumab': { name: 'nivolumab', cls: 'Anti-PD-1 antibody', ...IO },
  'octreotide (modified release)': { name: 'octreotide LAR', cls: 'Somatostatin analogue', ...SSA },
  'olaparib': { name: 'olaparib', cls: 'PARP inhibitor', common: [T.anaemia, T.nv, T.fatigue, T.taste], serious: ['severe cytopenias'], rare: [T.secondary, T.pneumonitis, T.vte] },
  'osimertinib': { name: 'osimertinib', cls: 'EGFR tyrosine kinase inhibitor', common: [T.diarrhoea, T.rash, 'dry skin', 'paronychia', T.mucositis], serious: [T.pneumonitis, T.qt], rare: [T.lvef, 'keratitis', T.scar] },
  'oxaliplatin': { name: 'oxaliplatin', cls: 'Platinum', common: ['cumulative peripheral neuropathy (may be permanent)', 'cold-induced pharyngolaryngeal/peripheral dysaesthesia', T.nv, T.fatigue, T.myelo], serious: [T.fn, T.hsr], rare: [T.pneumonitis, 'immune haemolysis/thrombocytopenia', 'sinusoidal obstruction syndrome', T.pres] },
  'paclitaxel': { name: 'paclitaxel', cls: 'Taxane', ...CHEMO, common: [T.alopecia, T.neuropathy, T.myelo, T.fatigue, T.arthralgia], serious: [T.fn, T.hsr], rare: [T.pneumonitis, 'bradycardia'] },
  'palbociclib': { name: 'palbociclib', cls: 'CDK4/6 inhibitor', ...CDK46, common: [T.myelo, T.fatigue, T.mucositis, 'alopecia/hair thinning'] },
  'panitumumab': { name: 'panitumumab', cls: 'Anti-EGFR antibody', ...EGFR_AB },
  'pazopanib': { name: 'pazopanib', cls: 'VEGFR tyrosine kinase inhibitor', ...VEGF_TKI, common: [...VEGF_TKI.common, 'hair depigmentation'] },
  'pegfilgrastim': { name: 'pegfilgrastim', cls: 'G-CSF', ...GCSF, supportive: true },
  'pembrolizumab': { name: 'pembrolizumab', cls: 'Anti-PD-1 antibody', ...IO },
  'pemetrexed': { name: 'pemetrexed', cls: 'Antifolate', ...CHEMO, common: [T.fatigue, T.nv, T.myelo, T.rash, T.mucositis], serious: [T.fn, T.aki], rare: [T.pneumonitis] },
  'pertuzumab': { name: 'pertuzumab', cls: 'Anti-HER2 antibody', common: [T.diarrhoea, T.rash, T.fatigue], serious: [T.lvef], rare: [T.hsr] },
  'prednisolone': { name: 'prednisolone', cls: 'Corticosteroid', common: [T.hyperglycaemia, 'insomnia / mood changes', 'dyspepsia', 'increased appetite'], serious: ['infections'], rare: ['adrenal insufficiency on abrupt cessation'], supportive: true },
  'procarbazine': { name: 'procarbazine', cls: 'Alkylating agent (oral)', common: [T.myelo, T.nv, T.fatigue], serious: ['tyramine/alcohol-induced hypertensive crisis'], rare: [T.neuropathy, T.secondary] },
  'ramucirumab': { name: 'ramucirumab', cls: 'Anti-VEGFR2 antibody', ...VEGF_AB },
  'regorafenib': { name: 'regorafenib', cls: 'Multikinase inhibitor', ...VEGF_TKI, common: [T.hfs, T.fatigue, T.hypertension, T.diarrhoea, 'dysphonia', T.mucositis] },
  'relatlimab': { name: 'relatlimab', cls: 'Anti-LAG-3 antibody', ...IO },
  'ribociclib': { name: 'ribociclib', cls: 'CDK4/6 inhibitor', ...CDK46, common: [T.myelo, T.nv, T.fatigue, T.liver], serious: [T.qt, T.hepatotox], rare: [T.pneumonitis, T.scar] },
  's-1': { name: 'S-1', cls: 'Fluoropyrimidine (oral)', fp: true, ...FP, common: [...FP.common, T.myelo, 'skin hyperpigmentation', 'epiphora'] },
  'sacituzumab govitecan': { name: 'sacituzumab govitecan', cls: 'Anti-TROP2 antibody–drug conjugate', common: [T.myelo, T.diarrhoea, T.nv, T.alopecia, T.fatigue], serious: [T.fn, T.severeDiarrhoea], rare: [T.hsr] },
  'selpercatinib': { name: 'selpercatinib', cls: 'RET tyrosine kinase inhibitor', common: ['dry mouth', T.hypertension, T.diarrhoea, T.fatigue, T.oedema, T.liver], serious: [T.hepatotox, T.qt, T.bleeding], rare: [T.hsr, T.pneumonitis] },
  'sorafenib': { name: 'sorafenib', cls: 'Multikinase inhibitor', ...VEGF_TKI },
  'sotorasib': { name: 'sotorasib', cls: 'KRAS G12C inhibitor', common: [T.diarrhoea, T.nv, T.fatigue, T.arthralgia, T.liver], serious: [T.hepatotox, T.pneumonitis], rare: [] },
  'sunitinib': { name: 'sunitinib', cls: 'VEGFR tyrosine kinase inhibitor', ...VEGF_TKI, common: [...VEGF_TKI.common, 'skin/hair depigmentation'] },
  'talazoparib': { name: 'talazoparib', cls: 'PARP inhibitor', common: [T.anaemia, T.myelo, T.fatigue, T.nv, 'alopecia/hair thinning'], serious: ['severe cytopenias'], rare: [T.secondary] },
  'tamoxifen': { name: 'tamoxifen', cls: 'SERM', common: [T.hotFlush, 'vaginal discharge/dryness', T.fatigue, 'mood changes'], serious: [T.vte, 'endometrial cancer'], rare: ['cataracts', 'fatty liver'] },
  'tarlatamab': { name: 'tarlatamab', cls: 'DLL3 × CD3 bispecific T-cell engager', common: ['pyrexia', T.taste, T.fatigue, T.appetite], serious: [T.crs, T.icans], rare: [T.fn] },
  'temozolomide': { name: 'temozolomide', cls: 'Alkylating agent (oral)', common: [T.nv, T.fatigue, T.constipation, 'thrombocytopenia'], serious: ['prolonged myelosuppression'], rare: ['Pneumocystis jirovecii pneumonia (with RT)', T.hepatotox, T.secondary] },
  'tislelizumab': { name: 'tislelizumab', cls: 'Anti-PD-1 antibody', ...IO },
  'topotecan': { name: 'topotecan', cls: 'Topoisomerase I inhibitor', ...CHEMO, common: [T.myelo, T.fatigue, T.nv, T.alopecia] },
  'toripalimab': { name: 'toripalimab', cls: 'Anti-PD-1 antibody', ...IO },
  'trabectedin': { name: 'trabectedin', cls: 'Alkylating agent', common: [T.nv, T.fatigue, T.myelo, T.liver], serious: [T.hepatotox, 'rhabdomyolysis', T.fn], rare: ['capillary leak syndrome', T.lvef, T.extravasation] },
  'trametinib': { name: 'trametinib', cls: 'MEK inhibitor', ...BRAF_MEK },
  'trastuzumab': { name: 'trastuzumab', cls: 'Anti-HER2 antibody', common: [T.hsr, T.fatigue, T.diarrhoea], serious: [T.lvef], rare: [T.pneumonitis] },
  'trastuzumab deruxtecan': { name: 'trastuzumab deruxtecan', cls: 'Anti-HER2 antibody–drug conjugate', common: [T.nv, T.fatigue, T.alopecia, T.myelo], serious: ['interstitial lung disease / pneumonitis'], rare: [T.lvef] },
  'trastuzumab emtansine': { name: 'trastuzumab emtansine', cls: 'Anti-HER2 antibody–drug conjugate', common: [T.fatigue, 'thrombocytopenia', T.liver, T.nv, T.neuropathy], serious: [T.hepatotox, T.bleeding], rare: [T.pneumonitis, T.lvef] },
  'tremelimumab': { name: 'tremelimumab', cls: 'Anti-CTLA-4 antibody', ...CTLA4 },
  'trifluridine/tipiracil': { name: 'trifluridine/tipiracil', cls: 'Nucleoside analogue (oral)', ...CHEMO, common: [T.myelo, T.nv, T.fatigue, T.diarrhoea, T.appetite] },
  'triptorelin': { name: 'triptorelin', cls: 'GnRH agonist', ...ADT, rare: [...ADT.rare, 'initial tumour flare'] },
  'tucatinib': { name: 'tucatinib', cls: 'HER2 tyrosine kinase inhibitor', common: [T.diarrhoea, T.nv, T.fatigue, T.liver], serious: [T.severeDiarrhoea, T.hepatotox], rare: [] },
  'vinblastine': { name: 'vinblastine', cls: 'Vinca alkaloid', ...CHEMO, common: [T.myelo, T.constipation, T.neuropathy, T.fatigue], rare: [T.extravasation] },
  'vincristine': { name: 'vincristine', cls: 'Vinca alkaloid', common: [T.neuropathy, T.constipation, 'jaw pain'], serious: ['paralytic ileus', T.extravasation], rare: ['SIADH (hyponatraemia)'] },
  'vinorelbine': { name: 'vinorelbine', cls: 'Vinca alkaloid', ...CHEMO, common: [T.myelo, T.constipation, T.fatigue, T.neuropathy], rare: [T.extravasation, 'paralytic ileus'] },
  'zoledronic acid': { name: 'zoledronic acid', cls: 'Bisphosphonate', common: ['acute-phase reaction', 'hypocalcaemia'], serious: [T.onj, T.aki], rare: ['atypical femoral fracture', 'uveitis/scleritis'] },
  'zolbetuximab': { name: 'zolbetuximab', cls: 'Anti-CLDN18.2 antibody', common: [T.nv, T.appetite, T.fatigue], serious: [T.hsr], rare: [] },
};

// Fill in any tier a drug leaves out
for (const d of Object.values(DRUGS)) for (const t of ['common', 'serious', 'rare']) d[t] ||= [];

// What each intent means, said once in the note
export const INTENT = {
  adjuvant: {
    label: 'Adjuvant', word: 'adjuvant',
    text: 'Curative-intent adjuvant therapy aimed at eradicating micrometastatic disease and reducing recurrence risk; explained that treatment lowers but does not eliminate relapse risk, and some patients are cured by surgery alone.',
    alt: 'observation alone',
  },
  neoadjuvant: {
    label: 'Neoadjuvant', word: 'neoadjuvant',
    text: 'Curative-intent neoadjuvant therapy to downstage tumour, facilitate resection and treat micrometastatic disease early; explained that response is not guaranteed, disease may progress on treatment, and toxicity may delay or preclude surgery.',
    alt: 'upfront surgery',
  },
  perioperative: {
    label: 'Perioperative', word: 'perioperative',
    text: 'Curative-intent perioperative therapy to downstage tumour, facilitate resection and reduce recurrence risk; explained that disease may progress on treatment, toxicity may delay or preclude surgery, and postoperative therapy may not be completed.',
    alt: 'surgery alone',
  },
  definitive: {
    label: 'Definitive', word: 'definitive',
    text: 'Definitive curative-intent chemoradiotherapy, with systemic therapy as radiosensitiser; explained that cure is not guaranteed and persistent or recurrent disease may require further treatment or salvage surgery.',
    alt: 'radiotherapy alone',
  },
  curative: {
    label: 'Curative', word: 'curative-intent',
    text: 'Primary curative-intent systemic therapy; explained that cure is the aim but not guaranteed, response will be monitored with markers and imaging, and residual or relapsed disease may require further treatment.',
    alt: 'best supportive care alone',
  },
  palliative: {
    label: 'Palliative', word: 'palliative',
    text: 'Non-curative palliative intent aimed at disease control, symptom relief, survival prolongation and maintaining quality of life; explained that response is not guaranteed, interval imaging will guide continuation while benefit outweighs toxicity, and treatment may be stopped at any time.',
    alt: 'best supportive care alone',
  },
};

// A regimen's setting in the list maps to an intent
// Germ cell tumours and GTN are treated with curative intent even when metastatic
export const CURATIVE_TUMOURS = ['Germ cell', 'GTN'];
export const SETTING_INTENT = { adjuvant: 'adjuvant', neoadjuvant: 'neoadjuvant', perioperative: 'perioperative', chemoradiation: 'definitive', metastatic: 'palliative', maintenance: 'palliative' };
