import type { ProfileDetails, Student } from '../context/AuthContext';

export function profileProgress(student: Student, details: ProfileDetails = student) {
  const fields = [
    ['Registered name', student.full_name.trim()],
    ['Student email', student.email.trim()],
    ['USN', student.usn.trim()],
    ['Branch', details.branch?.trim()],
    ['Semester', details.semester],
    ['Section', details.section?.trim()],
    ['Bio', details.bio?.trim()],
    ['Skills', details.skills.length],
  ] as const;
  const missing = fields.filter(([, value]) => !value).map(([label]) => label);
  const done = fields.length - missing.length;
  return { done, total: fields.length, missing, percent: Math.round(done * 100 / fields.length) };
}

export function profileFields(student: Student): ProfileDetails {
  const { display_name, branch, semester, section, phone, headline, bio, looking_for, skills } = student;
  return { display_name, branch, semester, section, phone, headline, bio, looking_for, skills };
}

// Browser-only profiles predate account syncing. Load a draft only after the student opts in.
export function browserProfile(student: Student): ProfileDetails | null {
  try {
    const saved = JSON.parse(localStorage.getItem('campus.profile.' + student.usn) || 'null');
    if (!saved || !['name', 'department', 'semester', 'headline', 'bio', 'lookingFor']
      .every(key => typeof saved[key] === 'string') || !Array.isArray(saved.skills)
      || !saved.skills.every((item: unknown) => typeof item === 'string')) return null;
    return {
      ...profileFields(student),
      display_name: saved.name || student.display_name,
      branch: saved.department || student.branch,
      semester: /^[1-8]$/.test(saved.semester.trim()) ? Number(saved.semester) : student.semester,
      headline: saved.headline,
      bio: saved.bio,
      looking_for: saved.lookingFor,
      skills: saved.skills,
    };
  } catch {
    return null;
  }
}
