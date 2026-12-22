import { BriefcaseBusiness, CalendarDays, ChevronDown, Clock, MapPin } from 'lucide-react';
import { sampleJobs } from '../lib/partTimeJobs';

function hourLabel(hour: number) {
  return (hour % 12 || 12) + (hour < 12 ? ' am' : ' pm');
}

export function PartTimeJobsPage() {
  return (
    <div className="space-y-5 text-campus-navy">
      <header className="rounded-2xl bg-campus-navy p-6 text-white sm:p-8">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#ffdc97]">
          <BriefcaseBusiness size={17} aria-hidden="true" /> Sample listings
        </p>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">Part-time jobs</h1>
        <p className="mt-2 text-sm leading-relaxed text-campus-mist">
          Compare shifts and hourly pay around campus. These example jobs are closed to applications.
        </p>
      </header>

      <section aria-label="Sample part-time jobs" className="grid items-start gap-4 md:grid-cols-3">
        {sampleJobs.map(({ role, employer, location, rate, days, start, hours, duties, icon: Icon, color }) => (
          <article key={role} className="rounded-2xl border border-campus-sand bg-white p-5 shadow-subtle">
            <div className="flex items-center justify-between gap-2">
              <Icon aria-hidden="true" className={'h-11 w-11 rounded-xl p-2.5 ' + color} />
              <p className="text-sm text-campus-green-dark">
                <strong className="text-xl font-extrabold">₹{rate}</strong> / hour
              </p>
            </div>
            <h2 className="mt-4 text-lg font-bold tracking-tight">{role}</h2>
            <p className="mt-1 text-sm text-campus-navy/75">{employer}</p>
            <ul className="my-5 space-y-3 text-sm [&_svg]:shrink-0 [&_svg]:text-campus-green">
              <li className="flex items-center gap-2"><MapPin size={16} aria-hidden="true" />{location}</li>
              <li className="flex items-center gap-2"><CalendarDays size={16} aria-hidden="true" />{days.join(' · ')}</li>
              <li className="flex items-center gap-2"><Clock size={16} aria-hidden="true" />{hourLabel(start)} – {hourLabel(start + hours)}</li>
            </ul>
            <details className="group border-t border-campus-sand">
              <summary className="flex cursor-pointer list-none items-center justify-between pt-4 text-sm font-bold text-campus-green-dark [&::-webkit-details-marker]:hidden">
                Shift details <span className="sr-only">for {role}</span>
                <ChevronDown size={17} aria-hidden="true" className="group-open:rotate-180" />
              </summary>
              <p className="my-3 text-sm leading-relaxed">{duties}</p>
              <dl className="space-y-2 rounded-xl bg-campus-cream-subtle p-3 text-sm">
                <div className="flex justify-between"><dt>Per shift · {hours} hrs</dt><dd>₹{hours * rate}</dd></div>
                <div className="flex justify-between font-bold"><dt>Per week · {hours * days.length} hrs</dt><dd>₹{hours * rate * days.length}</dd></div>
              </dl>
            </details>
          </article>
        ))}
      </section>
    </div>
  );
}
