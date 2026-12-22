import { ArrowUpRight, BriefcaseBusiness, Car, GraduationCap, PencilLine, ShoppingBag, Utensils } from 'lucide-react';
import { sampleJobs } from '../../lib/partTimeJobs';
import { Link } from 'react-router-dom';

const actions = [
  { to: '/services', title: 'Student services', detail: 'Offer writing help or find a writer.', icon: PencilLine, color: 'bg-[#E2EDE4] text-[#235037]' },
  { to: '/tiffins', title: 'Home-cooked tiffins', detail: 'Buy or sell a freshly made meal.', icon: Utensils, color: 'bg-[#FFEBD3] text-[#925020]' },
  { to: '/rides', title: 'Campus rides', detail: 'Book a seat or offer a lift.', icon: Car, color: 'bg-[#E4ECF8] text-[#345176]' },
  { to: '/resale', title: 'Second-hand market', detail: 'Buy and sell used student gear.', icon: ShoppingBag, color: 'bg-[#DDF1EF] text-[#24605C]' },
  { to: '/services?type=tutoring', title: 'Peer tutoring', detail: 'Teach a topic or request a tutor.', icon: GraduationCap, color: 'bg-[#FBE6E4] text-[#92463F]' },
  { to: '/jobs', title: 'Part-time jobs', detail: 'Compare shifts and hourly pay.', icon: BriefcaseBusiness, color: 'bg-[#F0E8FA] text-[#67488A]' },
];

export function QuickActionsGrid({ counts }: { counts: (number | undefined)[] }) {
  return <nav aria-label="Student marketplaces" className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
    {actions.map(({ to, title, detail, icon: Icon, color }, i) => {
      const count = counts[i];
      const noun = ['post', 'tiffin', 'ride', 'item', 'tutoring post'][i];
      const label = to === '/jobs' ? sampleJobs.length + ' sample listings'
        : count === undefined ? null : count + ' ' + noun + (count === 1 ? '' : 's') + ' available';
      return <Link key={to} to={to} className="group flex flex-col rounded-2xl border border-campus-sand bg-white p-5 shadow-subtle transition hover:-translate-y-0.5 hover:border-campus-green/40 hover:shadow-md">
        <div className="flex items-center justify-between">
          <Icon aria-hidden="true" className={'h-11 w-11 rounded-xl p-2.5 ' + color} />
          <ArrowUpRight aria-hidden="true" className="h-5 w-5 text-campus-navy/50 group-hover:text-campus-green" />
        </div>
        <h2 className="mt-4 text-lg font-bold tracking-tight">{title}</h2>
        <p className="mb-4 mt-1 text-sm text-campus-navy/75">{detail}</p>
        {label && <p className="mt-auto border-t border-campus-sand pt-3 text-xs font-bold text-campus-green-dark">
          {label}
        </p>}
      </Link>;
    })}
  </nav>;
}
