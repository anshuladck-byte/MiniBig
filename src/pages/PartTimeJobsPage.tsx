import { BriefcaseBusiness } from 'lucide-react';

export function PartTimeJobsPage() {
  return <section className="space-y-5 text-campus-navy">
    <h1 className="text-3xl font-extrabold tracking-tight">Part-time jobs</h1>
    <div className="rounded-2xl border border-campus-sand bg-white px-6 py-12 text-center">
      <BriefcaseBusiness aria-hidden="true" className="mx-auto mb-4 h-12 w-12 rounded-xl bg-[#F0E8FA] p-3 text-[#67488A]"/>
      <h2 className="text-lg font-bold">No job openings yet</h2>
      <p className="mt-1 text-sm text-campus-navy/75">Campus job listings will appear here.</p>
    </div>
  </section>;
}
