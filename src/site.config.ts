// Lab-wide facts used across pages. Edit here; every page picks the change up.

export const site = {
  name: 'Huang Lab',
  subtitle: 'Precision Omics',
  title: 'Huang Lab | Precision Omics',
  description:
    'The Huang Lab at the Icahn School of Medicine at Mount Sinai identifies the genes that drive human disease and builds precision approaches to detect, treat, and prevent it.',
  institution: 'Icahn School of Medicine at Mount Sinai',
  department: 'Department of Genetics and Genomic Sciences',
  city: 'New York, NY',
  email: 'kuan-lin.huang@mssm.edu',
  pi: 'Kuan-lin Huang',
  founded: 2019, // lab members are highlighted on papers from this year on
  // Which papers the site shows: those the lab led that were published within
  // `recentMonths`, or have been cited at least `minCitations` times.
  selection: { recentMonths: 24, minCitations: 20 },
  links: {
    github: 'https://github.com/Huang-lab',
    scholar: 'https://scholar.google.com/citations?user=jLvQLMcAAAAJ',
    pubmed: 'https://pubmed.ncbi.nlm.nih.gov/?term=kuan-lin+huang&sort=date&size=200',
    x: 'https://x.com/kuanhuangtw',
    jrnlclub: 'https://www.jrnlclub.com/labs/huang-lab',
    institution: 'https://icahn.mssm.edu/',
  },
  nav: [
    { label: 'Research', path: '/research/' },
    { label: 'Software', path: '/software/' },
    { label: 'Publications', path: '/publications/' },
    { label: 'Press', path: '/press/' },
    { label: 'Team', path: '/team/' },
    { label: 'Join', path: '/join/' },
  ],
} as const;

/** Internal link that respects the configured base path. */
export function href(path: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  return `${base}${path}`;
}
