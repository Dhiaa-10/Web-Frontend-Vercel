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
