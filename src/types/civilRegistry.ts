import { PaginationParams } from "./api";

export type Gender = "Male" | "Female";
export type GenderType = Gender;
export type MaritalStatus = "Single" | "Married" | "Divorced" | "Widowed";
export type MaritalStatusType = MaritalStatus;
export type BloodGroupCode =
  | "OPositive"
  | "ONegative"
  | "APositive"
  | "ANegative"
  | "BPositive"
  | "BNegative"
  | "ABPositive"
  | "ABNegative";
export type FamilyMemberStatus = "Active" | "Divorced" | "Deceased" | "Separated";
export type PersonStatus = "Active" | "Deceased";
export type AccountStatus = "Active" | "PendingActivation" | "Suspended";

/**
 * Canonical backend BloodGroup enum mappings (1-based: 1=O+ .. 8=AB-)
 */
export const BLOOD_GROUP_OPTIONS: ReadonlyArray<{
  code: BloodGroupCode;
  num: number;
  label: string;
}> = [
  { code: "OPositive", num: 1, label: "O+" },
  { code: "ONegative", num: 2, label: "O-" },
  { code: "APositive", num: 3, label: "A+" },
  { code: "ANegative", num: 4, label: "A-" },
  { code: "BPositive", num: 5, label: "B+" },
  { code: "BNegative", num: 6, label: "B-" },
  { code: "ABPositive", num: 7, label: "AB+" },
  { code: "ABNegative", num: 8, label: "AB-" },
];

export const BLOOD_GROUP_BY_NUMBER: Record<number, string> = {
  1: "O+",
  2: "O-",
  3: "A+",
  4: "A-",
  5: "B+",
  6: "B-",
  7: "AB+",
  8: "AB-",
};

export const BLOOD_GROUP_CODE_TO_DISPLAY: Record<BloodGroupCode, string> = {
  OPositive: "O+",
  ONegative: "O-",
  APositive: "A+",
  ANegative: "A-",
  BPositive: "B+",
  BNegative: "B-",
  ABPositive: "AB+",
  ABNegative: "AB-",
};

export const BLOOD_GROUP_DISPLAY_TO_CODE: Record<string, BloodGroupCode> = {
  "O+": "OPositive",
  "O-": "ONegative",
  "A+": "APositive",
  "A-": "ANegative",
  "B+": "BPositive",
  "B-": "BNegative",
  "AB+": "ABPositive",
  "AB-": "ABNegative",
};

export const MARITAL_STATUS_LABELS: Record<MaritalStatus, string> = {
  Single: "أعزب / عزباء",
  Married: "متزوج / متزوجة",
  Divorced: "مطلق / مطلقة",
  Widowed: "أرمل / أرملة",
};

export const MARITAL_STATUS_BY_NUMBER: Record<number, MaritalStatus> = {
  1: "Single",
  2: "Married",
  3: "Divorced",
  4: "Widowed",
};

export const GENDER_LABELS: Record<Gender, string> = {
  Male: "ذكر",
  Female: "أنثى",
};

export const GENDER_BY_NUMBER: Record<number, Gender> = {
  1: "Male",
  2: "Female",
};

/**
 * Represents Person entity joined with ApplicationUser and NationalIdCard
 */
export interface CitizenCivilRecord {
  id: string;
  nationalNumber: string;
  firstName: string;
  fatherName: string;
  grandfatherName: string;
  familyName: string;
  fullName: string;
  motherName: string;
  dateOfBirth: string;
  placeOfBirth: string;
  gender: Gender | "";
  nationality: string;
  maritalStatus: MaritalStatus | "";
  bloodType: string; // Display label e.g. "O+", "A-" (empty if unknown)
  bloodGroup?: BloodGroupCode | ""; // Canonical backend enum code e.g. "OPositive"
  governorate: string;
  district: string;
  addressDetails: string;
  photoUrl: string;
  photoUpdatedAt?: string | null;
  rawPhotoUrl?: string; // Un-prefixed relative backend path for mutation payloads
  personStatus: PersonStatus;
  accountStatus: AccountStatus;
  phoneNumber: string;
  email: string;
  biometricRegistered: boolean;
  biometricMatchPercentage?: number;
  idCardIssueDate?: string;
  idCardExpiryDate?: string;
  qrPayload?: string;
  verificationUrl?: string | null;
  createdAt: string;
  activatedAt?: string;
}

export interface CivilServiceRequest {
  id: string;
  requestNumber: string;
  personId: string;
  personFullName: string;
  personNationalNumber: string;
  personPhoto: string;
  serviceTypeId: string;
  serviceName: string;
  serviceCode: string;
  branchId: string;
  branchName: string;
  status: "Pending" | "UnderReview" | "Approved" | "Rejected" | "Issued" | "Completed" | "Cancelled";
  submissionDate: string;
  completedDate?: string;
  fee?: number;
  isPaid?: boolean;
  rejectionReason?: string;
  officerNotes?: string;
  requestData?: Record<string, any>;
  attachments: {
    name: string;
    fileUrl: string;
    type: string;
  }[];
}

export type VitalEventType = "Birth" | "Death" | "Marriage";

export interface VitalEvent {
  id: string;
  eventType: VitalEventType;
  certificateNumber: string;
  registrationDate: string;
  eventDate: string;
  subjectName: string;
  subjectNationalNumber?: string;
  fatherName?: string;
  motherName?: string;
  spouseName?: string;
  hospitalName?: string;
  hospitalBranchId?: string;
  issuingBranchId?: string;
  courtName?: string;
  causeOfDeath?: string;
  placeOfEvent: string;
  governorate: string;
  district: string;
  status: "Registered" | "Verified" | "Archived";
  approvedByOfficer: string;
  documentPhotoUrl?: string;
  qrCodePayload?: string | null;
  verificationUrl?: string | null;
  gender?: Gender | "";
  dateOfBirth?: string;
  bloodType?: string;
  addressDetails?: string;
}

export interface CivilRegistryMetrics {
  totalRegisteredCitizens: number;
  pendingActivationsCount: number;
  processedTodayCount: number;
  vitalEventsThisMonthCount: number;
  activeCivilOfficersCount: number;
  biometricAccuracyPercentage: number;
}

export interface CitizenFilterParams extends PaginationParams {
  governorate?: string;
  accountStatus?: string;
  gender?: string;
}

export interface ServiceRequestFilterParams extends PaginationParams {
  status?: string;
  serviceCode?: string;
  branchId?: string;
}

export interface VitalEventFilterParams extends PaginationParams {
  eventType?: string;
  governorate?: string;
  dateFrom?: string;
  dateTo?: string;
}

export interface ActivateAccountDto {
  nationalNumber: string;
  branchId: string;
  officerUserId: string;
  biometricMatched: boolean;
  notes?: string;
}

export interface UpdateRequestStatusDto {
  requestId: string;
  status: "UnderReview" | "Approved" | "Rejected" | "Issued" | "Completed";
  rejectionReason?: string;
  officerNotes?: string;
}

export interface RegisterBirthCertificateDto {
  childFirstName: string;
  childGender: Gender;
  dateOfBirth: string;
  placeOfBirth: string;
  fatherNationalNumber: string;
  motherNationalNumber: string;
  hospitalOrganizationId?: string;
  governorate: string;
  district: string;
  addressDetails?: string;
  familyId?: string;
  bloodGroup?: number;
}

export interface RegisterDeathCertificateDto {
  deceasedNationalNumber: string;
  deathDate: string;
  placeOfDeath: string;
  causeOfDeath: string;
  hospitalOrganizationId?: string;
  governorate: string;
  district: string;
}

export interface RegisterMarriageContractDto {
  contractNumber: string;
  husbandNationalNumber: string;
  wifeNationalNumber: string;
  marriageDate: string;
  courtName: string;
  governorate: string;
}

export interface BirthCertificateDto {
  id: string;
  certificateNumber: string;
  issueDate: string;
  childPersonId: string;
  childNationalNumber: string;
  childFullName: string;
  gender: string;
  dateOfBirth: string;
  placeOfBirth: string;
  fatherPersonId: string;
  fatherNationalNumber: string;
  fatherFullName: string;
  motherPersonId: string;
  motherNationalNumber: string;
  motherFullName: string;
  hospitalBranchId: string;
  hospitalName: string;
  qrCodePayload?: string | null;
  verificationUrl?: string | null;
  createdAt: string;
  bloodGroup?: BloodGroupCode | string | number;
  bloodType?: string;
  governorate?: string;
  district?: string;
  addressDetails?: string;
}

export interface IssueBirthCertificateCommand {
  fatherNationalNumber: string;
  motherNationalNumber: string;
  firstName: string;
  dateOfBirth: string;
  placeOfBirth: string;
  gender: number; // 1 = Male, 2 = Female
  bloodGroup: number; // 1=OPos, 2=ONeg, 3=APos, 4=ANeg, 5=BPos, 6=BNeg, 7=ABPos, 8=ABNeg
  governorate: string;
  district: string;
  addressDetails: string;
  hospitalBranchId: string;
  familyId?: string;
  issuingBranchId: string;
  issueDate?: string;
}

export interface UpdateChildDataCommand {
  birthCertificateId: string;
  firstName?: string;
  bloodGroup?: number;
  placeOfBirth?: string;
  governorate?: string;
  district?: string;
  addressDetails?: string;
}

export interface DeathCertificateDto {
  id: string;
  certificateNumber: string;
  issueDate: string;
  personId: string;
  nationalNumber: string;
  fullName: string;
  dateOfBirth: string;
  gender: string;
  deathDate: string;
  placeOfDeath?: string;
  causeOfDeath?: string;
  hospitalBranchId: string;
  hospitalName: string;
  issuingBranchId: string;
  issuingBranchName: string;
  qrCodePayload?: string | null;
  verificationUrl?: string | null;
  createdAt: string;
  placeOfBirth?: string;
  governorate?: string;
  district?: string;
  addressDetails?: string;
  bloodGroup?: BloodGroupCode | string | number;
  bloodType?: string;
  maritalStatus?: MaritalStatus | string;
}

export interface IssueDeathCertificateCommand {
  nationalNumber: string;
  hospitalBranchId: string;
  issuingBranchId: string;
  deathDate: string;
  placeOfDeath?: string;
  causeOfDeath?: string;
}

export interface UpdateDeathCertificateCommand {
  deathCertificateId: string;
  deathDate: string;
  placeOfDeath?: string;
  causeOfDeath?: string;
}

export interface NationalIdCardDto {
  id: string;
  personId: string;
  nationalNumber: string;
  firstName?: string;
  fatherName?: string;
  grandfatherName?: string;
  familyName?: string;
  fullName: string;
  motherName?: string;
  photoUrl?: string | null;
  photoUpdatedAt?: string | null;
  rawPhotoUrl?: string;
  issuingBranchId: string;
  branchName: string;
  issueDate: string;
  expiryDate: string;
  qrCodePayload?: string | null;
  verificationUrl?: string | null;
  status: "Active" | "Expired" | "Suspended" | "Lost" | string;
  createdAt: string;
  dateOfBirth?: string;
  placeOfBirth?: string;
  gender?: Gender | string;
  nationality?: string;
  maritalStatus?: MaritalStatus | string;
  bloodGroup?: BloodGroupCode | string;
  bloodType?: string;
  governorate?: string;
  district?: string;
  addressDetails?: string;
  phoneNumber?: string;
  email?: string;
  personStatus?: PersonStatus | string;
}

export interface IssueNationalIdCardCommand {
  personId?: string;
  firstName?: string;
  fatherName?: string;
  grandfatherName?: string;
  familyName?: string;
  dateOfBirth?: string;
  placeOfBirth?: string;
  gender?: GenderType;
  nationality?: string;
  maritalStatus?: MaritalStatusType;
  governorate?: string;
  district?: string;
  addressDetails?: string;
  photoUrl?: string;
  bloodGroup?: string | number;
  issuingBranchId: string;
  issueDate?: string;
}

export interface RenewNationalIdCardCommand {
  nationalNumber: string;
  maritalStatus?: MaritalStatusType;
  governorate?: string;
  district?: string;
  addressDetails?: string;
  photoUrl?: string;
  issuingBranchId: string;
}

export interface UpdatePersonDataCommand {
  nationalNumber: string;
  firstName: string;
  fatherName: string;
  grandfatherName: string;
  familyName: string;
  dateOfBirth: string;
  placeOfBirth: string;
  maritalStatus: MaritalStatusType;
  governorate: string;
  district: string;
  addressDetails: string;
  photoUrl?: string;
  bloodGroup: string;
}

export interface FamilySummaryDto {
  id: string;
  familyNumber: string;
  headOfFamilyPersonId: string;
  headOfFamilyNationalNumber: string;
  headOfFamilyFullName: string;
  issuingBranchId: string;
  branchName: string;
  issueDate: string;
  expiryDate: string;
  status: "Active" | "Expired" | "Suspended" | string;
  activeMembersCount: number;
  createdAt: string;
}

export interface FamilyMemberDto {
  id: string;
  personId: string;
  nationalNumber: string;
  fullName: string;
  dateOfBirth: string;
  relationshipType: "Head" | "Wife" | "Son" | "Daughter" | string;
  status: FamilyMemberStatus | string;
  marriageContractId?: string;
  joinedAt: string;
  leftAt?: string;
}

export interface FamilyDto {
  id: string;
  familyNumber: string;
  headOfFamilyPersonId: string;
  headOfFamilyNationalNumber: string;
  headOfFamilyFullName: string;
  issuingBranchId: string;
  branchName: string;
  issueDate: string;
  expiryDate: string;
  qrCodePayload?: string | null;
  verificationUrl?: string | null;
  status: "Active" | "Expired" | "Suspended" | string;
  createdAt: string;
  members: FamilyMemberDto[];
}

export interface CreateFamilyCardCommand {
  husbandNationalNumber: string;
  wifeNationalNumber: string;
  marriageContractNumber: string;
  marriageDate: string;
  contractPhotoUrl?: string;
  issuingBranchId: string;
}

export interface RenewFamilyCardCommand {
  familyNumber: string;
  issuingBranchId: string;
}

export interface AddWifeCommand {
  husbandNationalNumber: string;
  wifeNationalNumber: string;
  marriageContractNumber: string;
  marriageDate: string;
  contractPhotoUrl?: string;
  issuingBranchId: string;
}

export interface UpdateFamilyMemberStatusCommand {
  familyMemberId: string;
  newStatus: FamilyMemberStatus;
  leftAt?: string;
}
