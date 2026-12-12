import { Setting } from '../models/index.js';
export const settings = async () => (await Setting.findOne()) || (await Setting.create({}));
