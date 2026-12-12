export const fail = (status, message) => {
  throw Object.assign(Error(message), { status });
};
export const pick = (o = {}, keys) =>
  Object.fromEntries(keys.filter((k) => typeof o[k] === 'string').map((k) => [k, o[k].trim()]));
export const password = (p) =>
  String(p).length >= 8 ? String(p) : fail(400, 'Password needs at least 8 characters');
