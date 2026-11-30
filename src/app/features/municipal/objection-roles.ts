// objection-roles.ts - O-01 FIX: ডাটাবেসের Code এর সাথে মিলানো
export type Action = 'FORWARD' | 'SEND_TO_DEPARTMENT' | 'RECOMMEND' | 'APPROVE' | 'VIEW_ALL' | 'SELECT_APPROVERS';

// ডাটাবেসের permission টেবিলে এই Code গুলোই আছে - UI শুধু ঐ নামটা চিনে
// নতুন Permission বানালে শুধু এইখানে Code টা যোগ করবেন, লজিক বদলাতে হবে না
export const PERM: Record<Action, string> = {
  FORWARD: 'objection.list.forward',
  SEND_TO_DEPARTMENT: 'objection.list.send_to_dept',
  RECOMMEND: 'objection.list.recommend',
  APPROVE: 'objection.list.approve',
  VIEW_ALL: 'objection.list.view_all',
  SELECT_APPROVERS: 'objection.list.select_approvers',
};

// কোন স্ট্যাটাসে কোন কাজ বাকি
export const STATUS_ACTION: Record<string, Action> = {
  SUBMITTED: 'FORWARD',
  COMMITTEE_REVIEW: 'SEND_TO_DEPARTMENT',
  WITH_DEPARTMENT: 'RECOMMEND',
  PENDING_COMMITTEE_APPROVAL: 'APPROVE',
};
export const OPEN_STATUS = Object.keys(STATUS_ACTION);
export const FINAL_STATUS = ['APPROVED', 'REJECTED'];
export const COMMITTEE_STATUS = ['COMMITTEE_REVIEW', 'PENDING_COMMITTEE_APPROVAL'];

/** ইউজারের এই কাজের পারমিশন আছে কিনা - ডাটাবেস থেকে আসা perms এর সাথে মিলায় */
export function can(perms: string[] | undefined, action: Action): boolean {
  return (perms ?? []).includes(PERM[action]);
}

/** ইউজার কি কোনো কর্মকর্তার কাজ করে (নাকি শুধু নাগরিক) */
export function isOfficer(perms: string[] | undefined): boolean {
  return (Object.keys(PERM) as Action[]).some(a => can(perms, a));
}

/** "আমার করণীয়": শুধু যে ধাপের কাজ করার অনুমতি আছে সেই ধাপের আপত্তি (VIEW_ALL শুধু "সব আপত্তি" ট্যাবের জন্য) */
export function todoStatuses(actions: string[] | undefined): string[] {
  return OPEN_STATUS.filter(s => can(actions, STATUS_ACTION[s]));
}

export const STATUS_BN: Record<string, string> = {
  SUBMITTED: 'জমা হয়েছে',
  COMMITTEE_REVIEW: 'কমিটিতে আছে',
  WITH_DEPARTMENT: 'বিভাগে যাচাই চলছে',
  PENDING_COMMITTEE_APPROVAL: 'কমিটির অনুমোদনের অপেক্ষায়',
  APPROVED: 'গৃহীত (চূড়ান্ত)',
  REJECTED: 'বাতিল (চূড়ান্ত)',
};

export const ACTION_BN: Record<string, string> = {
  SUBMIT: 'আপত্তি জমা দেওয়া হয়েছে',
  FORWARD: 'মেয়র কমিটিতে পাঠিয়েছেন',
  SEND_TO_DEPARTMENT: 'কমিটি বিভাগে পাঠিয়েছে',
  RECOMMEND: 'বিভাগ সুপারিশ দিয়েছে',
  COMMITTEE_APPROVE: 'কমিটি অনুমোদন দিয়েছে',
  RETURN_TO_DEPARTMENT: 'কমিটি বিভাগে ফেরত পাঠিয়েছে',
    SELECT_APPROVERS: 'কমিটির সদস্য বাছাই করা হয়েছে',
  MEMBER_APPROVE: 'সদস্য অনুমোদন দিয়েছেন',
  RETURN_SELECTION: 'সদস্য ফেরত পাঠিয়েছেন',
};