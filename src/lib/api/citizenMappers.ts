import { apiClient, getApiBaseUrl } from "./client";
import { filesService } from "./filesService";
import { getToken } from "./tokenStorage";
import { CitizenAccountStatusDto } from "./authService";
import {
  AccountStatus,
  BLOOD_GROUP_BY_NUMBER,
  BLOOD_GROUP_CODE_TO_DISPLAY,
  BLOOD_GROUP_DISPLAY_TO_CODE,
  BloodGroupCode,
  CitizenCivilRecord,
  GENDER_BY_NUMBER,
  GENDER_LABELS,
  Gender,
  MARITAL_STATUS_BY_NUMBER,
  MARITAL_STATUS_LABELS,
  MaritalStatus,
  NationalIdCardDto,
  PersonStatus,
} from "@/types/civilRegistry";

const CODE_TO_ENUM_SET = new Set<string>(Object.keys(BLOOD_GROUP_CODE_TO_DISPLAY));

function cleanStr(val: unknown): string {
  if (val === undefined || val === null) return "";
  const s = String(val).trim();
  if (s === "—" || s === "-" || s === "غير محدد" || s === "null" || s === "undefined") {
    return "";
  }
  return s;
}

/**
 * Normalizes any backend blood group value (1..8, "OPositive", "O+") to canonical enum code ("OPositive".."ABNegative").
 */
export function normalizeBloodGroupCode(val: unknown): BloodGroupCode | "" {
  if (val === undefined || val === null || val === "") return "";
  if (typeof val === "number") {
    const display = BLOOD_GROUP_BY_NUMBER[val];
    return display ? BLOOD_GROUP_DISPLAY_TO_CODE[display] ?? "" : "";
  }
  const str = String(val).trim();
  if (/^[1-8]$/.test(str)) {
    const display = BLOOD_GROUP_BY_NUMBER[Number(str)];
    return display ? BLOOD_GROUP_DISPLAY_TO_CODE[display] ?? "" : "";
  }
  if (CODE_TO_ENUM_SET.has(str)) {
    return str as BloodGroupCode;
  }
  const upper = str.toUpperCase();
  if (BLOOD_GROUP_DISPLAY_TO_CODE[upper]) {
    return BLOOD_GROUP_DISPLAY_TO_CODE[upper];
  }
  // Case-insensitive match against enum names (e.g. "opositive")
  for (const key of CODE_TO_ENUM_SET) {
    if (key.toLowerCase() === str.toLowerCase()) {
      return key as BloodGroupCode;
    }
  }
  return "";
}

/**
 * Formats any backend blood group value (1..8, "OPositive", "O+") into display format ("O+".."AB-").
 */
export function formatBloodGroupDisplay(val: unknown): string {
  const code = normalizeBloodGroupCode(val);
  if (code) return BLOOD_GROUP_CODE_TO_DISPLAY[code];
  return cleanStr(val);
}

/**
 * Normalizes gender value (1/2, 0/1, "Male"/"Female", "ذكر"/"أنثى") to canonical "Male" | "Female" | "".
 */
export function normalizeGender(val: unknown): Gender | "" {
  if (val === undefined || val === null || val === "") return "";
  if (typeof val === "number") {
    if (val === 0 || val === 1) return "Male";
    if (val === 2) return "Female";
    return GENDER_BY_NUMBER[val] ?? "";
  }
  const str = String(val).trim();
  const lower = str.toLowerCase();
  if (lower === "1" || lower === "0" || lower === "male" || str === "ذكر") return "Male";
  if (lower === "2" || lower === "female" || str === "أنثى" || str === "انثى") return "Female";
  return "";
}

export function formatGenderArabic(val: unknown): string {
  const g = normalizeGender(val);
  return g ? GENDER_LABELS[g] : "";
}

/**
 * Normalizes marital status value (1..4, "Single".."Widowed", Arabic) to canonical MaritalStatus | "".
 */
export function normalizeMaritalStatus(val: unknown): MaritalStatus | "" {
  if (val === undefined || val === null || val === "") return "";
  if (typeof val === "number") {
    return MARITAL_STATUS_BY_NUMBER[val] ?? "";
  }
  const str = String(val).trim();
  if (/^[1-4]$/.test(str)) {
    return MARITAL_STATUS_BY_NUMBER[Number(str)] ?? "";
  }
  const lower = str.toLowerCase();
  if (lower === "single" || str.includes("أعزب") || str.includes("عزباء")) return "Single";
  if (lower === "married" || str.includes("متزوج")) return "Married";
  if (lower === "divorced" || str.includes("مطلق")) return "Divorced";
  if (lower === "widowed" || str.includes("أرمل")) return "Widowed";
  return "";
}

export function formatMaritalStatusArabic(val: unknown): string {
  const ms = normalizeMaritalStatus(val);
  return ms ? MARITAL_STATUS_LABELS[ms] : "";
}

export function normalizePersonStatus(val: unknown): PersonStatus {
  const str = cleanStr(val).toLowerCase();
  if (str === "3" || str === "deceased" || str === "متوفى") return "Deceased";
  return "Active";
}

export function normalizeAccountStatus(val: unknown): AccountStatus {
  const str = cleanStr(val).toLowerCase();
  if (str === "active" || str === "نشط") return "Active";
  if (str === "suspended" || str === "معلق" || str === "deactivated") return "Suspended";
  return "PendingActivation";
}

/**
 * Splits an Arabic full name into 4 parts without duplicating tokens into missing segments.
 */
export function splitArabicFullName(fullName?: string | null): {
  firstName: string;
  fatherName: string;
  grandfatherName: string;
  familyName: string;
} {
  const parts = (fullName || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return { firstName: "", fatherName: "", grandfatherName: "", familyName: "" };
  }
  if (parts.length === 1) {
    return { firstName: parts[0], fatherName: "", grandfatherName: "", familyName: "" };
  }
  if (parts.length === 2) {
    return { firstName: parts[0], fatherName: parts[1], grandfatherName: "", familyName: "" };
  }
  if (parts.length === 3) {
    return { firstName: parts[0], fatherName: parts[1], grandfatherName: "", familyName: parts[2] };
  }
  return {
    firstName: parts[0],
    fatherName: parts[1],
    grandfatherName: parts[2],
    familyName: parts.slice(3).join(" "),
  };
}

/**
 * Preserves relative `/uploads/...` path for mutation commands when a full backend URL is passed.
 */
export function toRelativeUploadPath(url?: string | null): string | undefined {
  if (!url || !url.trim()) return undefined;
  const trimmed = url.trim();
  const baseUrl = getApiBaseUrl();
  if (baseUrl && trimmed.startsWith(baseUrl)) {
    return trimmed.slice(baseUrl.length) || undefined;
  }
  const uploadsIdx = trimmed.indexOf("/uploads/");
  if (uploadsIdx > 0 && /^https?:\/\//i.test(trimmed)) {
    return trimmed.slice(uploadsIdx);
  }
  return trimmed;
}

export interface ExtractedPersonFields {
  personId: string;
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
  bloodGroupCode: BloodGroupCode | "";
  bloodType: string;
  governorate: string;
  district: string;
  addressDetails: string;
  rawPhotoUrl: string;
  photoUrl: string;
  phoneNumber: string;
  email: string;
  personStatus: PersonStatus;
  createdAt: string;
}

/**
 * Extracts citizen/person fields across all possible backend property aliases and nested `person`/`citizen` objects.
 */
export function extractRawPersonFields(raw: any): ExtractedPersonFields {
  const src = raw && typeof raw === "object" ? raw : {};
  const nested =
    (src.person && typeof src.person === "object" ? src.person : null) ||
    (src.citizen && typeof src.citizen === "object" ? src.citizen : null) ||
    {};
  const nestedAddress =
    src.address && typeof src.address === "object" && !Array.isArray(src.address)
      ? src.address
      : nested.address && typeof nested.address === "object" && !Array.isArray(nested.address)
      ? nested.address
      : {};

  const pick = (...keys: string[]): unknown => {
    for (const k of keys) {
      const v = src[k];
      if (v !== undefined && v !== null && String(v).trim() !== "") return v;
      const nv = nested[k];
      if (nv !== undefined && nv !== null && String(nv).trim() !== "") return nv;
      const av = nestedAddress[k];
      if (av !== undefined && av !== null && String(av).trim() !== "") return av;
    }
    return undefined;
  };

  const explicitFirst = cleanStr(pick("firstName", "childFirstName"));
  const explicitFather = cleanStr(pick("fatherName", "middleName"));
  const explicitGrandfather = cleanStr(pick("grandfatherName"));
  const explicitFamily = cleanStr(pick("familyName", "lastName"));
  const rawFullName = cleanStr(pick("fullName", "personFullName", "childFullName"));

  const split = splitArabicFullName(rawFullName);
  const firstName = explicitFirst || split.firstName;
  const fatherName = explicitFather || split.fatherName;
  const grandfatherName = explicitGrandfather || split.grandfatherName;
  const familyName = explicitFamily || split.familyName;

  const joinedName = [firstName, fatherName, grandfatherName, familyName].filter(Boolean).join(" ");
  const fullName = rawFullName || joinedName;

  const rawBlood = pick("bloodGroup", "bloodType");
  const rawPhoto = cleanStr(pick("photoUrl", "personPhoto"));

  return {
    personId: cleanStr(pick("childPersonId", "personId", "id")),
    nationalNumber: cleanStr(pick("nationalNumber", "nationalId", "childNationalNumber")),
    firstName,
    fatherName,
    grandfatherName,
    familyName,
    fullName,
    motherName: cleanStr(pick("motherName", "motherFullName")),
    dateOfBirth: cleanStr(pick("dateOfBirth", "birthDate", "dob")),
    placeOfBirth: cleanStr(pick("placeOfBirth", "birthPlace")),
    gender: normalizeGender(pick("gender")),
    nationality: cleanStr(pick("nationality")),
    maritalStatus: normalizeMaritalStatus(pick("maritalStatus")),
    bloodGroupCode: normalizeBloodGroupCode(rawBlood),
    bloodType: formatBloodGroupDisplay(rawBlood),
    governorate: cleanStr(pick("governorate", "residenceGovernorate", "currentGovernorate")),
    district: cleanStr(pick("district", "directorate", "residenceDirectorate", "currentDistrict")),
    addressDetails: cleanStr(
      pick("addressDetails", "residenceDetails", "address", "currentAddress")
    ),
    rawPhotoUrl: rawPhoto,
    photoUrl: rawPhoto ? filesService.getFullUrl(rawPhoto) : "",
    phoneNumber: cleanStr(pick("phoneNumber", "phone")),
    email: cleanStr(pick("email")),
    personStatus: normalizePersonStatus(pick("personStatus")),
    createdAt: cleanStr(pick("createdAt")),
  };
}

// Per-token memoization for 403-forbidden endpoints so non-authorized roles never repeat 403 calls
const forbiddenEndpointsByToken = new Map<string, Set<string>>();

function isForbiddenError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  return (
    msg.includes("403") ||
    msg.includes("الصلاحية") ||
    lower.includes("forbidden") ||
    lower.includes("unauthorized")
  );
}

function getForbiddenSet(): Set<string> {
  const token = getToken() || "anonymous";
  let set = forbiddenEndpointsByToken.get(token);
  if (!set) {
    // Keep only current session token to avoid unbounded growth
    forbiddenEndpointsByToken.clear();
    set = new Set<string>();
    forbiddenEndpointsByToken.set(token, set);
  }
  return set;
}

async function safeFetchEndpoint<T>(endpoint: string): Promise<T | null> {
  const forbidden = getForbiddenSet();
  if (forbidden.has(endpoint)) return null;
  try {
    const res = await apiClient.get<T>(endpoint);
    return res.data ?? null;
  } catch (err) {
    if (isForbiddenError(err)) {
      forbidden.add(endpoint);
    }
    return null;
  }
}

export async function tryFetchAllPersons(): Promise<any[] | null> {
  return safeFetchEndpoint<any[]>("/api/v1/Person");
}

export async function tryFetchBirthCertificates(): Promise<any[] | null> {
  return safeFetchEndpoint<any[]>("/api/v1/birth-certificates");
}

export async function tryFetchPassportHistory(nationalNumber: string): Promise<any[] | null> {
  const forbidden = getForbiddenSet();
  if (forbidden.has("/api/v1/passports/history")) return null;
  try {
    const res = await apiClient.get<any[]>(
      `/api/v1/passports/history/${encodeURIComponent(nationalNumber)}`
    );
    return res.data ?? null;
  } catch (err) {
    if (isForbiddenError(err)) {
      forbidden.add("/api/v1/passports/history");
    }
    return null;
  }
}

/**
 * Normalizes a NationalIdCardDto (optionally enriched with a matching `/api/v1/Person` record).
 */
export function mapNationalIdCardDto(raw: any, personRaw?: any): NationalIdCardDto {
  const cardFields = extractRawPersonFields(raw);
  const personFields = personRaw ? extractRawPersonFields(personRaw) : null;

  const pickStr = (a: string, b?: string): string => a || b || "";

  const firstName = pickStr(personFields?.firstName || "", cardFields.firstName);
  const fatherName = pickStr(personFields?.fatherName || "", cardFields.fatherName);
  const grandfatherName = pickStr(personFields?.grandfatherName || "", cardFields.grandfatherName);
  const familyName = pickStr(personFields?.familyName || "", cardFields.familyName);
  const fullName =
    cardFields.fullName ||
    personFields?.fullName ||
    [firstName, fatherName, grandfatherName, familyName].filter(Boolean).join(" ");

  const rawPhoto = cardFields.rawPhotoUrl || personFields?.rawPhotoUrl || "";
  const bloodGroup = cardFields.bloodGroupCode || personFields?.bloodGroupCode || undefined;
  const bloodType = cardFields.bloodType || personFields?.bloodType || undefined;
  const gender = cardFields.gender || personFields?.gender || undefined;
  const maritalStatus = cardFields.maritalStatus || personFields?.maritalStatus || undefined;

  return {
    id: raw?.id || "",
    personId: cardFields.personId || personFields?.personId || raw?.personId || "",
    nationalNumber: cardFields.nationalNumber || personFields?.nationalNumber || "",
    firstName: firstName || undefined,
    fatherName: fatherName || undefined,
    grandfatherName: grandfatherName || undefined,
    familyName: familyName || undefined,
    fullName,
    motherName: pickStr(cardFields.motherName, personFields?.motherName) || undefined,
    photoUrl: rawPhoto || undefined,
    photoUpdatedAt: raw?.photoUpdatedAt ?? personRaw?.photoUpdatedAt ?? undefined,
    rawPhotoUrl: rawPhoto || undefined,
    issuingBranchId: raw?.issuingBranchId || "",
    branchName: raw?.branchName || "",
    issueDate: raw?.issueDate || "",
    expiryDate: raw?.expiryDate || "",
    qrCodePayload: raw?.qrCodePayload || undefined,
    verificationUrl: raw?.verificationUrl ?? undefined,
    status: raw?.status || "Active",
    createdAt: raw?.createdAt || personFields?.createdAt || "",
    dateOfBirth: pickStr(cardFields.dateOfBirth, personFields?.dateOfBirth) || undefined,
    placeOfBirth: pickStr(cardFields.placeOfBirth, personFields?.placeOfBirth) || undefined,
    gender: gender || undefined,
    nationality: pickStr(cardFields.nationality, personFields?.nationality) || undefined,
    maritalStatus: maritalStatus || undefined,
    bloodGroup,
    bloodType,
    governorate: pickStr(cardFields.governorate, personFields?.governorate) || undefined,
    district: pickStr(cardFields.district, personFields?.district) || undefined,
    addressDetails: pickStr(cardFields.addressDetails, personFields?.addressDetails) || undefined,
    phoneNumber: pickStr(cardFields.phoneNumber, personFields?.phoneNumber) || undefined,
    email: pickStr(cardFields.email, personFields?.email) || undefined,
    personStatus: personFields?.personStatus || cardFields.personStatus,
  };
}

/**
 * Merges two normalized `NationalIdCardDto` objects without letting empty or undefined fields clobber existing data.
 */
export function mergeNationalIdCardDtos(
  base: NationalIdCardDto | null | undefined,
  detail: NationalIdCardDto | null | undefined
): NationalIdCardDto | null {
  if (!base) return detail ?? null;
  if (!detail) return base;

  const pick = <T,>(primary: T | undefined | null, fallback: T | undefined | null): T | undefined => {
    if (primary !== undefined && primary !== null && String(primary).trim() !== "") {
      return primary;
    }
    return fallback ?? undefined;
  };

  return {
    ...base,
    id: pick(detail.id, base.id) || "",
    personId: pick(detail.personId, base.personId) || "",
    nationalNumber: pick(detail.nationalNumber, base.nationalNumber) || "",
    firstName: pick(detail.firstName, base.firstName),
    fatherName: pick(detail.fatherName, base.fatherName),
    grandfatherName: pick(detail.grandfatherName, base.grandfatherName),
    familyName: pick(detail.familyName, base.familyName),
    fullName: pick(detail.fullName, base.fullName) || "",
    motherName: pick(detail.motherName, base.motherName),
    photoUrl: detail.photoUrl !== undefined ? detail.photoUrl : base.photoUrl,
    photoUpdatedAt:
      detail.photoUpdatedAt !== undefined ? detail.photoUpdatedAt : base.photoUpdatedAt,
    rawPhotoUrl: pick(detail.rawPhotoUrl, base.rawPhotoUrl),
    issuingBranchId: pick(detail.issuingBranchId, base.issuingBranchId) || "",
    branchName: pick(detail.branchName, base.branchName) || "",
    issueDate: pick(detail.issueDate, base.issueDate) || "",
    expiryDate: pick(detail.expiryDate, base.expiryDate) || "",
    qrCodePayload:
      detail.qrCodePayload !== undefined ? detail.qrCodePayload : base.qrCodePayload,
    verificationUrl:
      detail.verificationUrl !== undefined ? detail.verificationUrl : base.verificationUrl,
    status: pick(detail.status, base.status) || "Active",
    createdAt: pick(detail.createdAt, base.createdAt) || "",
    dateOfBirth: pick(detail.dateOfBirth, base.dateOfBirth),
    placeOfBirth: pick(detail.placeOfBirth, base.placeOfBirth),
    gender: pick(detail.gender, base.gender),
    nationality: pick(detail.nationality, base.nationality),
    maritalStatus: pick(detail.maritalStatus, base.maritalStatus),
    bloodGroup: pick(detail.bloodGroup, base.bloodGroup),
    bloodType: pick(detail.bloodType, base.bloodType),
    governorate: pick(detail.governorate, base.governorate),
    district: pick(detail.district, base.district),
    addressDetails: pick(detail.addressDetails, base.addressDetails),
    phoneNumber: pick(detail.phoneNumber, base.phoneNumber),
    email: pick(detail.email, base.email),
    personStatus: pick(detail.personStatus, base.personStatus),
  };
}

export interface CitizenLookupSources {
  nationalNumber: string;
  personRaw?: any | null;
  cardRaw?: any | null;
  birthCertRaw?: any | null;
  passportRaw?: any | null;
  accountStatus?: CitizenAccountStatusDto | null;
}

/**
 * Merges all available backend sources into a single clean `CitizenCivilRecord` with NO fake placeholders.
 */
export function buildCitizenCivilRecordFromSources(
  sources: CitizenLookupSources
): CitizenCivilRecord | null {
  const { personRaw, cardRaw, birthCertRaw, passportRaw, accountStatus } = sources;
  if (!personRaw && !cardRaw && !birthCertRaw && !passportRaw && !accountStatus) {
    return null;
  }

  const person = personRaw ? extractRawPersonFields(personRaw) : null;
  const card = cardRaw ? extractRawPersonFields(cardRaw) : null;
  const birth = birthCertRaw ? extractRawPersonFields(birthCertRaw) : null;
  const passport = passportRaw ? extractRawPersonFields(passportRaw) : null;

  const accFullName = cleanStr(accountStatus?.personFullName);
  const accSplit = splitArabicFullName(accFullName);

  const firstName =
    person?.firstName || card?.firstName || birth?.firstName || passport?.firstName || accSplit.firstName;
  const fatherName =
    person?.fatherName || card?.fatherName || birth?.fatherName || passport?.fatherName || accSplit.fatherName;
  const grandfatherName =
    person?.grandfatherName ||
    card?.grandfatherName ||
    birth?.grandfatherName ||
    passport?.grandfatherName ||
    accSplit.grandfatherName;
  const familyName =
    person?.familyName || card?.familyName || birth?.familyName || passport?.familyName || accSplit.familyName;

  const fullName =
    person?.fullName ||
    card?.fullName ||
    birth?.fullName ||
    passport?.fullName ||
    accFullName ||
    [firstName, fatherName, grandfatherName, familyName].filter(Boolean).join(" ");

  const rawPhotoUrl =
    card?.rawPhotoUrl ||
    person?.rawPhotoUrl ||
    passport?.rawPhotoUrl ||
    cleanStr((accountStatus as any)?.photoUrl);

  const bloodGroup =
    person?.bloodGroupCode || card?.bloodGroupCode || birth?.bloodGroupCode || passport?.bloodGroupCode || "";
  const bloodType =
    person?.bloodType || card?.bloodType || birth?.bloodType || passport?.bloodType || "";

  const gender = person?.gender || card?.gender || birth?.gender || passport?.gender || "";
  const maritalStatus =
    person?.maritalStatus || card?.maritalStatus || passport?.maritalStatus || "";

  return {
    id:
      person?.personId ||
      card?.personId ||
      birth?.personId ||
      passport?.personId ||
      accountStatus?.personId ||
      "",
    nationalNumber:
      person?.nationalNumber ||
      card?.nationalNumber ||
      birth?.nationalNumber ||
      passport?.nationalNumber ||
      accountStatus?.nationalNumber ||
      sources.nationalNumber,
    firstName,
    fatherName,
    grandfatherName,
    familyName,
    fullName,
    motherName:
      person?.motherName || card?.motherName || birth?.motherName || passport?.motherName || "",
    dateOfBirth:
      person?.dateOfBirth || card?.dateOfBirth || birth?.dateOfBirth || passport?.dateOfBirth || "",
    placeOfBirth:
      person?.placeOfBirth ||
      card?.placeOfBirth ||
      birth?.placeOfBirth ||
      passport?.placeOfBirth ||
      "",
    gender,
    nationality:
      person?.nationality || card?.nationality || birth?.nationality || passport?.nationality || "",
    maritalStatus,
    bloodType,
    bloodGroup,
    governorate:
      person?.governorate || card?.governorate || birth?.governorate || passport?.governorate || "",
    district: person?.district || card?.district || birth?.district || passport?.district || "",
    addressDetails:
      person?.addressDetails ||
      card?.addressDetails ||
      birth?.addressDetails ||
      passport?.addressDetails ||
      "",
    photoUrl: rawPhotoUrl ? filesService.getFullUrl(rawPhotoUrl) : "",
    photoUpdatedAt:
      cardRaw?.photoUpdatedAt ??
      personRaw?.photoUpdatedAt ??
      passportRaw?.photoUpdatedAt ??
      undefined,
    rawPhotoUrl: rawPhotoUrl || undefined,
    personStatus: person?.personStatus || card?.personStatus || "Active",
    accountStatus: accountStatus?.hasRegisteredAccount
      ? normalizeAccountStatus(accountStatus.status)
      : "PendingActivation",
    phoneNumber: cleanStr(accountStatus?.phoneNumber) || person?.phoneNumber || card?.phoneNumber || "",
    email: cleanStr(accountStatus?.email) || person?.email || card?.email || "",
    biometricRegistered: Boolean(cardRaw || rawPhotoUrl),
    idCardIssueDate: cardRaw?.issueDate || undefined,
    idCardExpiryDate: cardRaw?.expiryDate || undefined,
    qrPayload: cardRaw?.qrCodePayload || undefined,
    verificationUrl: cardRaw?.verificationUrl ?? undefined,
    createdAt:
      card?.createdAt || person?.createdAt || cleanStr(accountStatus?.createdAt) || "",
    activatedAt: accountStatus?.activatedAt || undefined,
  };
}
