import bcrypt from 'bcryptjs';
import { User, List } from './models/index.js';
// Admin-managed lists used by the Program Outcome (PO) and Teaching Plan forms.
// They are created once (and tagged with their form) and are edited by the super admin under Dropdowns.
const PO = 'Program Outcome (PO) form',
  TP = 'Teaching Plan form';
const SEM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
const FORM_LISTS = [
  [PO, 'PO - Class Name', ['B.A. III']],
  [PO, 'PO - Semester', SEM.map((s) => 'Semester ' + s)],
  [TP, 'Programme / Class', ['BA']],
  [TP, 'Plan - Semester', SEM],
  [TP, 'Plan - Blooms Level', ['Remember', 'Understand', 'Apply', 'Analyze', 'Evaluate', 'Create']],
  [TP, 'Teaching Methodology', ['Lecture', 'ICT tools (PPTs, videos)', 'Group Discussion', 'Case Studies']],
  [TP, 'Teaching Aids / Resources', ['Text Book']],
  [TP, 'Plan - Assessment Mode', ['Online', 'Offline', 'Hybrid']],
];
export default async function seed() {
  const { ADMIN_USER = 'admin', ADMIN_PASS } = process.env;
  if (!(await User.exists({ role: 'admin' })))
    await User.create({
      username: ADMIN_USER,
      password: await bcrypt.hash(ADMIN_PASS, 10),
      role: 'admin',
    });
  if (!(await List.exists({}))) {
    const c = {
      'Academic Programmes & Knowledge Dissemination':
        'Webinar;National Conference;International Conference;Seminar;Workshop;Guest Lecture;Invited Talk;Expert Lecture;Symposium;Panel Discussion;Orientation Programme;Induction Programme;Commemorative Day Celebration;National / International Day Celebration',
      'Faculty Development, Training & Skill Enhancement':
        'Faculty Development Programme (FDP);Professional Development Programme;Refresher Course;Short-Term Course;Training Programme;Hands-on Training;Skill Development Programme',
      'Courses, Experiential Learning & Field-Based Activities':
        'Certificate Course;Value-Added Course;Add-on Course;Industrial Visit;Field Visit;Educational Visit;Field Work;Field Project;Internship;Educational Tour / Study Tour',
      'Extension, Outreach & Community Engagement':
        'Community Engagement Programme;Extension Activity;Outreach Programme;Social Awareness Programme;NSS Activity;NCC Activity;Environmental Awareness Programme;Tree Plantation / Cleanliness Drive;Blood Donation Camp;Health Awareness / Medical Camp',
      'Student Competitions & Creative Activities':
        'Quiz Competition;Essay Writing Competition;Article Writing Competition;Elocution / Debate Competition;Poetry Writing / Recitation Competition;Rangoli Competition;Poster Presentation Competition;Slogan Writing Competition;Project Competition;Science Exhibition / Model Competition;Technical Competition',
      'Cultural, Sports & Wellness Activities':
        'Cultural Programme;Annual Gathering;Sports Competition / Tournament;Yoga / Fitness Activity',
      'Research, Innovation & Scholarly Activities':
        'Research Project Presentation;Research Paper Presentation;Book Exhibition / Book Review',
      'Collaborations, Industry Linkages & Career Development':
        'MoU Collaborative Activity;Alumni Interaction;Industrial Interaction;Entrepreneurship Development Programme;Placement / Career Guidance Programme;Competitive Examination Guidance',
      'Institutional, Departmental & Stakeholder Engagement':
        'Interdepartmental Activity;Student Association Activity;Departmental Meeting;Parents-Teacher Meeting;Any Other Activity',
    };
    await List.insertMany([
      ...Object.entries(c).map(([key, v]) => ({ key, parent: true, values: v.split(';') })),
      {
        key: 'Level of Activity',
        values:
          'Departmental;Interdepartmental;Institutional;University;State;National;International'.split(
            ';',
          ),
      },
      { key: 'Mode of organising Activity', values: ['Offline', 'Online', 'Hybrid'] },
      {
        key: 'Participants',
        values: [
          'Students',
          'Teachers',
          'Non-Teaching Staff',
          'Industry',
          'Community',
          'Multiple Stakeholders',
        ],
      },
    ]);
  }
  for (const [form, key, values] of FORM_LISTS) {
    const l = await List.findOne({ key });
    if (!l) await List.create({ key, form, values });
    else if (l.form !== form) await List.updateOne({ _id: l._id }, { form });
  }
}
