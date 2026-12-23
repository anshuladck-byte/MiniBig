import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, GraduationCap, LockKeyhole, Pencil, Plus, Sparkles, X } from 'lucide-react';
import { useAuth, type Student, type ProfileDetails } from '../context/AuthContext';
import { usePreferences } from '../lib/preferences';
import { profileFields, profileProgress } from '../lib/profile';
import { explain } from '../lib/api';
import { Button } from '../components/common/Button';

const card = 'rounded-xl border border-campus-divider bg-white';
const input = 'mt-2 block w-full min-w-0';

function Progress({ student, details }: { student: Student; details?: ProfileDetails }) {
  const { done, total, percent, missing } = profileProgress(student, details);
  return <section className="rounded-xl bg-[#EAF3ED] p-4 text-[#235037]">
    <div className="flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-sm font-bold">
        {percent === 100 && <CheckCircle2 size={17}/>}
        {percent === 100 ? 'Profile complete' : 'Profile completion'}
      </h2>
      <strong className="text-sm">{percent}%</strong>
    </div>
    <div role="progressbar" aria-label="Profile completion" aria-valuenow={percent}
      className="mt-2.5 h-2 overflow-hidden rounded-full bg-[#CDDFD2]">
      <div className="h-full rounded-full bg-campus-green transition-all" style={{ width: percent + '%' }}/>
    </div>
    <p className="mt-2.5 text-xs leading-relaxed" aria-live="polite">
      {done} of {total} details added{missing.length > 0 && ' · Still to add — ' + missing.join(', ')}
    </p>
  </section>;
}

function ProfileEditor({ student, onClose }: { student: Student; onClose: (saved: boolean) => void }) {
  const { updateProfile } = useAuth();
  const [draft, setDraft] = useState(() => profileFields(student));
  const [skill, setSkill] = useState('');
  const [skillError, setSkillError] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const change = (patch: Partial<ProfileDetails>) => {
    setDraft(current => ({ ...current, ...patch }));
    setError('');
  };

  function addSkill() {
    const value = skill.trim();
    if (!value) return;
    if (draft.skills.length >= 12) return setSkillError('You can add up to 12 skills.');
    if (draft.skills.some(s => s.toLowerCase() === value.toLowerCase())) return setSkillError('That skill is already listed.');
    setSkillError('');
    change({ skills: [...draft.skills, value] });
    setSkill('');
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const skills = [...draft.skills];
    if (skill.trim() && !skills.some(s => s.toLowerCase() === skill.trim().toLowerCase())) skills.push(skill.trim());
    if (skills.length > 12) return setError('You can add up to 12 skills.');
    const values = { ...draft, skills };
    const changes = Object.fromEntries(Object.entries(values).filter(([key, value]) =>
      JSON.stringify(value) !== JSON.stringify(student[key as keyof ProfileDetails])));
    setBusy(true);
    setError('');
    try {
      await updateProfile(changes);
      onClose(true);
    } catch (err) {
      setError(explain(err, 'Could not save your profile. Please try again.'));
      setBusy(false);
    }
  }

  function field(key: 'display_name' | 'branch' | 'section' | 'phone' | 'headline' | 'looking_for',
    label: string, limit: number, placeholder: string) {
    return <label className="block min-w-0 text-xs font-bold">{label}
      <input className={input} value={draft[key] ?? ''} maxLength={limit} placeholder={placeholder}
        {...(key === 'phone' ? { type: 'tel', inputMode: 'numeric' as const, pattern: '[0-9]{10,15}', title: 'Enter 10 to 15 digits' } : {})}
        onChange={e => change({ [key]: e.target.value || null })}/>
    </label>;
  }

  return <form onSubmit={save} className={card + ' mx-auto max-w-2xl p-5 text-campus-navy sm:p-7'}>
    <h1 className="page-title">{profileProgress(student).percent === 100 ? 'Edit profile' : 'Complete your profile'}</h1>
    <p className="mb-5 mt-1 text-sm text-campus-navy/70">Save what you know now. You can finish the rest anytime.</p>
    <Progress student={student} details={draft}/>
    <fieldset disabled={busy} className="mt-5 min-w-0 space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {field('branch', 'Branch', 100, 'e.g. Computer Science')}
        <div className="grid min-w-0 grid-cols-2 gap-3">
          <label className="min-w-0 text-xs font-bold">Semester
            <select className={input} value={draft.semester ?? ''} onChange={e => change({ semester: Number(e.target.value) || null })}>
              <option value="">Select</option>
              {[1,2,3,4,5,6,7,8].map(n => <option key={n}>{n}</option>)}
            </select>
          </label>
          {field('section', 'Section', 12, 'e.g. A')}
        </div>
      </div>
      <label className="block text-xs font-bold">Bio
        <textarea className={input} value={draft.bio ?? ''} maxLength={500} rows={3}
          placeholder="What do you enjoy studying or working on?" onChange={e => change({ bio: e.target.value || null })}/>
      </label>
      <div>
        <label htmlFor="skill" className="text-xs font-bold">Skills · {draft.skills.length}/12</label>
        <div className="mt-1.5 flex gap-2">
          <input id="skill" placeholder="e.g. Python or sketching" className={input + ' !mt-0 min-w-0'} maxLength={32}
            value={skill} onChange={e => { setSkill(e.target.value); setSkillError(''); setError(''); }}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addSkill(); } }}/>
          <Button type="button" size="sm" variant="secondary" icon={<Plus size={14}/>} onClick={addSkill}>Add</Button>
        </div>
        {skillError && <p role="alert" className="mt-1 text-xs text-red-700">{skillError}</p>}
        <div className="mt-2 flex flex-wrap gap-2">
          {draft.skills.map((s, index) => <button type="button" key={index} aria-label={'Remove ' + s}
            className="flex max-w-full items-center gap-1 rounded-lg bg-[#EAF3ED] px-2 py-1 text-xs text-[#235037]"
            onClick={() => { setSkillError(''); change({ skills: draft.skills.filter((_, i) => i !== index) }); }}>
            <span className="break-all">{s}</span><X className="shrink-0" size={14}/>
          </button>)}
        </div>
      </div>
      <h2 className="border-t border-campus-sand pt-4 text-sm font-bold">Optional details</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {field('display_name', 'Display name', 100, student.full_name)}
        {field('phone', 'Private phone number', 15, '10 to 15 digits')}
      </div>
      {field('headline', 'Headline', 100, 'e.g. Engineering student and peer tutor')}
      {field('looking_for', 'Looking for', 180, 'e.g. A study group for data structures')}
      <p className="flex gap-2 text-xs leading-relaxed text-campus-navy/70"><LockKeyhole size={15} className="shrink-0"/>
        Your phone stays private. Listings use the contact details you enter separately.</p>
    </fieldset>
    {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
    <div className="mt-5 flex justify-end gap-2 border-t border-campus-sand pt-4">
      <Button type="button" variant="ghost" disabled={busy} onClick={() => onClose(false)}>Cancel</Button>
      <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</Button>
    </div>
  </form>;
}

export function ProfilePage() {
  const { student } = useAuth();
  const { prefs } = usePreferences();
  const [params, setParams] = useSearchParams();
  const [saved, setSaved] = useState(false);
  if (!student) return null;
  if (params.get('edit') === '1') return <ProfileEditor student={student} onClose={success => {
    setSaved(success);
    setParams({}, { replace: true });
    window.scrollTo(0, 0);
  }}/>;

  const name = student.display_name || student.full_name;
  const complete = profileProgress(student).percent === 100;
  const joined = student.created_at && new Date(student.created_at.slice(0, 10) + 'T00:00:00')
    .toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  const details = [
    ['Registered name', student.full_name],
    ['Student email', student.email],
    ['USN', prefs.hideUsn ? null : student.usn],
    ['Phone', student.phone],
    ['Branch', student.branch],
    ['Semester', student.semester],
    ['Section', student.section],
    ['Member since', joined],
  ].filter(([, value]) => value);

  return <div className="mx-auto max-w-4xl space-y-6 pb-8 text-campus-navy">
    {saved && <p role="status" className="flex items-center gap-2 rounded-xl bg-[#EAF3ED] p-3 text-sm text-[#235037]">
      <CheckCircle2 size={16}/> Profile saved to your account.
    </p>}
    <div className={card}>
      <div className="p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
          <div aria-hidden="true" className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-campus-green-subtle text-2xl font-bold text-campus-green-dark">
            {name.split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase()}
          </div>
          <Button size="sm" variant={complete ? 'secondary' : 'primary'} icon={<Pencil size={14}/>}
            onClick={() => { setParams({ edit: '1' }, { replace: true }); window.scrollTo(0, 0); }}>
            {complete ? 'Edit profile' : 'Complete your profile'}
          </Button>
        </div>
        <h1 className="page-title">{name}</h1>
        {student.headline && <p className="mt-1 break-words text-sm font-medium text-campus-green">{student.headline}</p>}
        {student.bio && <p className="mt-3 max-w-prose whitespace-pre-wrap [overflow-wrap:anywhere]">{student.bio}</p>}
        <div className="mt-5"><Progress student={student}/></div>
      </div>
    </div>

    <div className="grid items-start gap-5 md:grid-cols-5">
      <section className={card + ' min-w-0 p-5 sm:p-6 md:col-span-3'}>
        <h2 className="section-title flex items-center gap-2"><GraduationCap size={20} className="text-campus-green"/>Student details</h2>
        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
          {details.map(([label, value]) => <div key={label} className="min-w-0">
            <dt className="metadata">{label}</dt>
            <dd className="mt-1 break-words text-sm font-semibold [overflow-wrap:anywhere]">{value}</dd>
          </div>)}
        </dl>
      </section>
      <section className={card + ' min-w-0 p-5 sm:p-6 md:col-span-2'}>
        <h2 className="section-title flex items-center gap-2"><Sparkles size={18} className="text-campus-green"/>Skills</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {student.skills.length === 0 && <p className="text-sm leading-relaxed text-campus-navy/70">Add a subject you can tutor or a skill you enjoy using.</p>}
          {student.skills.map(s => <span key={s} className="max-w-full [overflow-wrap:anywhere] rounded-full bg-campus-green-subtle px-2.5 py-1.5 text-xs font-semibold text-[#235037]">{s}</span>)}
        </div>
        {student.looking_for && <div className="mt-5 border-t border-campus-sand pt-4">
          <h3 className="text-sm font-bold">Looking for</h3>
          <p className="mt-1 break-words text-sm leading-relaxed">{student.looking_for}</p>
        </div>}
      </section>
    </div>
  </div>;
}
