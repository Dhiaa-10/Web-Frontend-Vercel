export interface MedicalDiagnosis {
  id: string;
  medicalRecordId: string;
  diagnosisName: string;
  icdCode?: string;
  description?: string;
  doctorName?: string;
  diagnosedAt: string;
  treatmentPlan?: string;
  status?: "Active" | "Resolved" | "UnderObservation";
  hospitalName?: string;
}

export interface MedicalOperation {
  id: string;
  medicalRecordId: string;
  operationName: string;
  operationDate: string;
  surgeonName?: string;
  hospitalName?: string;
  anesthesiaType?: string;
  complications?: string;
  notes?: string;
}

export interface ChronicDisease {
  id: string;
  medicalRecordId: string;
  diseaseName: string;
  icdCode?: string;
  diagnosedDate: string;
  status: "Active" | "Managed" | "Controlled";
  severity?: "Mild" | "Moderate" | "Severe";
  treatingDoctor?: string;
  medications?: string[];
}

export interface MedicalRecord {
  id: string;
  personId: string;
  patientNationalNumber: string;
  patientFullName: string;
  patientGender: string;
  patientDateOfBirth: string;
  patientPlaceOfBirth?: string;
  patientMaritalStatus?: string;
  patientGovernorate?: string;
  patientDistrict?: string;
  patientAddressDetails?: string;
  patientPhotoUrl?: string;
  patientPhone?: string;
  bloodGroup: string;
  allergies?: string[];
  emergencyContactPhone?: string;
  emergencyContactName?: string;
  organizationBranchId: string;
  hospitalName: string;
  admissionDate?: string;
  dischargeDate?: string;
  isVisibleToPerson: boolean;
  diagnoses: MedicalDiagnosis[];
  operations: MedicalOperation[];
  chronicDiseases: ChronicDisease[];
  createdAt: string;
}

export interface HospitalDashboardMetrics {
  registeredVitalEventsCount: number;
  monthlyBirthsCount: number;
  monthlyDeathsCount: number;
  activeDoctorsCount: number;
  totalAuthorizedStaff: number;
  accessLogsCount: number;
  activeInpatients: number;
  icuOccupancyPercentage: number;
  recentAccessLogs: {
    id: string;
    doctorName: string;
    action: string;
    patientName: string;
    patientId: string;
    timestamp: string;
  }[];
}

export interface AddDiagnosisDto {
  patientNationalNumber?: string;
  diagnosisName: string;
  icdCode?: string;
  description?: string;
  doctorName: string;
  treatmentPlan?: string;
  status?: "Active" | "Resolved" | "UnderObservation";
  hospitalName?: string;
}

export interface AddOperationDto {
  patientNationalNumber?: string;
  operationName: string;
  operationDate: string;
  surgeonName: string;
  hospitalName: string;
  anesthesiaType?: string;
  complications?: string;
  notes?: string;
}

export interface AddChronicDiseaseDto {
  patientNationalNumber?: string;
  diseaseName: string;
  icdCode?: string;
  diagnosedDate: string;
  status: "Active" | "Managed" | "Controlled";
  severity?: "Mild" | "Moderate" | "Severe";
  treatingDoctor?: string;
  medications?: string[];
}

export interface ToggleVisibilityDto {
  recordId: string;
  isVisible: boolean;
}

/**
 * Exact Backend contract for IssueBirthCertificateCommand inside
 * POST /api/v1/employee/service-requests (BIRTH_CERTIFICATE_REGISTRATION).
 * Note: gender & bloodGroup MUST be integers (no JsonStringEnumConverter on server).
 */
export interface HospitalBirthCertificatePayload {
  fatherNationalNumber: string; // required, length 11
  motherNationalNumber: string; // required, length 11, !== fatherNationalNumber
  firstName: string; // required, max 50 chars (first name only)
  dateOfBirth: string; // required, "yyyy-MM-dd", <= today (UTC)
  placeOfBirth: string; // required, max 100 chars
  gender: 1 | 2; // required: 1 = Male, 2 = Female
  bloodGroup: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8; // required: 1=O+ .. 8=AB-
  governorate: string; // required, max 50 chars
  district: string; // required, max 50 chars
  addressDetails: string; // required, max 200 chars
  hospitalBranchId: string; // required, Guid
  familyId: string; // required, Guid
  issuingBranchId: string; // required, Guid (active Civil Registry branch)
  issueDate?: string; // optional, "yyyy-MM-DD"
}

export interface SubmitHospitalBirthNotificationRequest {
  serviceTypeId: string;
  payload: HospitalBirthCertificatePayload;
}

/**
 * Exact Backend contract for IssueDeathCertificateCommand inside
 * POST /api/v1/employee/service-requests (DEATH_CERTIFICATE_REGISTRATION).
 */
export interface HospitalDeathCertificatePayload {
  nationalNumber: string; // required, length 11
  hospitalBranchId: string; // required, Guid
  issuingBranchId: string; // required, Guid (active Civil Registry branch)
  deathDate: string; // required, "yyyy-MM-dd", <= today (UTC)
  placeOfDeath?: string; // optional, max 200 chars
  causeOfDeath?: string; // optional, max 500 chars
}

export interface SubmitHospitalDeathNotificationRequest {
  serviceTypeId: string;
  payload: HospitalDeathCertificatePayload;
}
