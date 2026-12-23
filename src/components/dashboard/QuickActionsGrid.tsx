import { ArrowUpRight, BriefcaseBusiness, Car, GraduationCap, PencilLine, ShoppingBag, Utensils } from 'lucide-react';
import { Link } from 'react-router-dom';

const actions = [
  { to: '/services', title: 'Student services', detail: 'Offer writing help or find a writer.', icon: PencilLine },
  { to: '/tiffins', title: 'Home-cooked tiffins', detail: 'Buy or sell a freshly made meal.', icon: Utensils },
  { to: '/rides', title: 'Campus rides', detail: 'Book a seat or offer a lift.', icon: Car },
  { to: '/resale', title: 'Second-hand market', detail: 'Buy and sell used student gear.', icon: ShoppingBag },
  { to: '/services?type=tutoring', title: 'Peer tutoring', detail: 'Teach a topic or request a tutor.', icon: GraduationCap },
  { to: '/jobs', title: 'Part-time jobs', detail: 'Compare shifts and hourly pay.', icon: BriefcaseBusiness },
];

export function QuickActionsGrid({ counts }: { counts: (number | undefined)[] }) {
  return <nav aria-label="Student marketplaces" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
    {actions.map(({ to, title, detail, icon: Icon }, i) => {
      const count = counts[i];
      const noun = ['post', 'tiffin', 'ride', 'item', 'tutoring post'][i];
      const label = to === '/jobs' ? 'No current openings'
        : count === undefined ? null : count + ' ' + noun + (count === 1 ? '' : 's') + ' available';
      return <Link key={to} to={to} className="group flex min-w-0 flex-col rounded-xl border border-campus-divider bg-white p-4 transition-colors duration-150 hover:border-campus-green sm:p-5">
        <div className="flex items-center justify-between">
          <Icon aria-hidden="true" className="h-5 w-5 shrink-0 text-campus-muted" />
          <ArrowUpRight aria-hidden="true" className="h-4 w-4 text-campus-muted group-hover:text-campus-green" />
        </div>
        <h3 className="card-title mt-3">{title}</h3>
        <p className="mb-3 mt-1 text-campus-muted">{detail}</p>
        {label && <p className="metadata mt-auto border-t border-campus-divider pt-3">
          {label}
        </p>}
      </Link>;
    })}
  </nav>;
}
