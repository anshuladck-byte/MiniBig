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
