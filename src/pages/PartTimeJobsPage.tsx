import { BriefcaseBusiness } from 'lucide-react';

export function PartTimeJobsPage() {
  return <section className="space-y-5 text-campus-navy">
    <h1 className="page-title">Part-time jobs</h1>
    <div className="rounded-xl border border-campus-divider bg-white px-6 py-12 text-center">
      <BriefcaseBusiness aria-hidden="true" className="mx-auto mb-4 h-8 w-8 text-campus-muted"/>
      <h2 className="section-title">No job openings yet</h2>
      <p className="mt-1 text-sm text-campus-navy/75">Campus job listings will appear here.</p>
    </div>
  </section>;
}
