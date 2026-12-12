import mongoose from 'mongoose';
const { Schema, model } = mongoose;
const user = new Schema({
  username: { type: String, unique: true, required: true, trim: true },
  password: String,
  role: { type: String, enum: ['admin', 'hod'], default: 'hod' },
  department: String,
  hodName: String,
  designation: String,
  qualification: String,
  mobile: String,
  email: String,
  signature: String,
  photo: String,
  resetHash: String,
  resetUntil: Date,
  changedAt: Date,
});
user.set('toJSON', {
  transform: (d, r) => {
    delete r.password;
    delete r.resetHash;
    delete r.resetUntil;
    return r;
  },
});
export const User = model('User', user);
export const List = model(
  'List',
  new Schema({
    key: { type: String, required: true, unique: true },
    parent: Boolean,
    form: String,
    custom: Boolean,
    values: [String],
  }),
);
export const Activity = model(
  'Activity',
  new Schema(
    {
      owner: { type: Schema.Types.ObjectId, index: true },
      department: String,
      hodName: String,
      signature: String,
      data: Object,
      files: Object,
    },
    { timestamps: true, minimize: false },
  ),
);
export const Setting = model(
  'Setting',
  new Schema({
    collegeName: { type: String, default: 'SANGAMESHWAR COLLEGE, SOLAPUR' },
    address: { type: String, default: 'SOLAPUR - 413 001 (MAHARASHTRA)' },
    accreditation: { type: String, default: "Accredited by NAAC with 'A' Grade" },
    welcome: String,
    notice: String,
  }),
);
export const Share = model(
  'Share',
  new Schema(
    {
      token: { type: String, required: true, unique: true },
      activity: { type: Schema.Types.ObjectId, required: true, index: true },
      signed: Boolean,
      format: { type: String, enum: ['pdf', 'docx'] },
      createdBy: Schema.Types.ObjectId,
      // Optional expiry; MongoDB removes the link automatically once this date passes.
      expiresAt: { type: Date, index: { expireAfterSeconds: 0 } },
    },
    { timestamps: true },
  ),
);
// Programme Outcomes (POs/PSOs) and Course Outcomes (COs) document, one per saved form.
export const Outcome = model(
  'Outcome',
  new Schema(
    {
      owner: { type: Schema.Types.ObjectId, index: true },
      department: String,
      data: Object,
    },
    { timestamps: true, minimize: false },
  ),
);
// Teaching plan (course-wise): objectives, COs, methodology, unit plan, assessment, resources.
export const TeachingPlan = model(
  'TeachingPlan',
  new Schema(
    {
      owner: { type: Schema.Types.ObjectId, index: true },
      department: String,
      data: Object,
    },
    { timestamps: true, minimize: false },
  ),
);
// Minutes of Meeting (MoM summary page).
export const Minute = model(
  'Minute',
  new Schema({ owner: { type: Schema.Types.ObjectId, index: true }, department: String, data: Object }, { timestamps: true, minimize: false }),
);
