import { apiClient } from "./client";
import { translateBackendError } from "@/lib/utils/errorTranslator";
import { filesService } from "./filesService";
import { formatBloodGroupDisplay } from "./citizenMappers";
import { serviceRequestsService } from "./serviceRequestsService";
import { ServiceRequestDto } from "@/types/serviceRequests";
import {
  MedicalRecord,
  HospitalDashboardMetrics,
  AddDiagnosisDto,
  AddOperationDto,
  AddChronicDiseaseDto,
  ToggleVisibilityDto,
  HospitalBirthCertificatePayload,
  HospitalDeathCertificatePayload,
  SubmitHospitalBirthNotificationRequest,
  SubmitHospitalDeathNotificationRequest,
} from "@/types/hospitals";

function normalizeMedicalRecord(rec: MedicalRecord): MedicalRecord {
  return {
    ...rec,
    bloodGroup: formatBloodGroupDisplay(rec.bloodGroup) || rec.bloodGroup,
    patientPhotoUrl: rec.patientPhotoUrl
      ? filesService.getFullUrl(rec.patientPhotoUrl)
      : undefined,
  };
}
export class ServiceUnavailableError extends Error {
  public readonly endpoint: string;

  constructor(endpoint: string) {
    super("هذه الخدمة غير متاحة حالياً.");
    this.name = "ServiceUnavailableError";
    this.endpoint = endpoint;
  }
}

export interface IHospitalService {
  getDashboardMetrics(): Promise<HospitalDashboardMetrics>;
  getMedicalRecords(search?: string): Promise<MedicalRecord[]>;
  getMedicalRecordByNationalNumber(nid: string): Promise<MedicalRecord | null>;
  addDiagnosis(dto: AddDiagnosisDto): Promise<MedicalRecord>;
  addOperation(dto: AddOperationDto): Promise<MedicalRecord>;
  addChronicDisease(dto: AddChronicDiseaseDto): Promise<MedicalRecord>;
  toggleRecordVisibility(dto: ToggleVisibilityDto): Promise<MedicalRecord>;
  submitBirthNotification(req: SubmitHospitalBirthNotificationRequest): Promise<ServiceRequestDto>;
  submitDeathNotification(req: SubmitHospitalDeathNotificationRequest): Promise<ServiceRequestDto>;
}

class HttpHospitalService implements IHospitalService {
  async getDashboardMetrics(): Promise<HospitalDashboardMetrics> {
    try {
      const res = await apiClient.get<HospitalDashboardMetrics>("/api/hospitals/metrics");
      return res.data;
    } catch {
      throw new ServiceUnavailableError("/api/hospitals/metrics");
    }
  }

  async getMedicalRecords(search?: string): Promise<MedicalRecord[]> {
    try {
      const res = await apiClient.get<MedicalRecord[]>(
        "/api/hospitals/records",
        search ? { search } : undefined
      );
      return (res.data ?? []).map(normalizeMedicalRecord);
    } catch (err: unknown) {
      const msg = translateBackendError(err instanceof Error ? err.message : String(err));
      throw new ServiceUnavailableError(`GET /api/hospitals/records — ${msg}`);
    }
  }

  async getMedicalRecordByNationalNumber(nid: string): Promise<MedicalRecord | null> {
    try {
      const res = await apiClient.get<MedicalRecord>(`/api/hospitals/records/${nid}`);
      return res.data ? normalizeMedicalRecord(res.data) : null;
    } catch (err: unknown) {
      const msg = translateBackendError(err instanceof Error ? err.message : String(err));
      throw new ServiceUnavailableError(`GET /api/hospitals/records/${nid} — ${msg}`);
    }
  }

  async addDiagnosis(dto: AddDiagnosisDto): Promise<MedicalRecord> {
    try {
      const res = await apiClient.post<MedicalRecord>("/api/hospitals/records/diagnoses", dto);
      return normalizeMedicalRecord(res.data);
    } catch (err: unknown) {
      const msg = translateBackendError(err instanceof Error ? err.message : String(err));
      throw new ServiceUnavailableError(`POST /api/hospitals/records/diagnoses — ${msg}`);
    }
  }

  async addOperation(dto: AddOperationDto): Promise<MedicalRecord> {
    try {
      const res = await apiClient.post<MedicalRecord>("/api/hospitals/records/operations", dto);
      return normalizeMedicalRecord(res.data);
    } catch (err: unknown) {
      const msg = translateBackendError(err instanceof Error ? err.message : String(err));
      throw new ServiceUnavailableError(`POST /api/hospitals/records/operations — ${msg}`);
    }
  }

  async addChronicDisease(dto: AddChronicDiseaseDto): Promise<MedicalRecord> {
    try {
      const res = await apiClient.post<MedicalRecord>("/api/hospitals/records/chronic-diseases", dto);
      return normalizeMedicalRecord(res.data);
    } catch (err: unknown) {
      const msg = translateBackendError(err instanceof Error ? err.message : String(err));
      throw new ServiceUnavailableError(`POST /api/hospitals/records/chronic-diseases — ${msg}`);
    }
  }

  async toggleRecordVisibility(dto: ToggleVisibilityDto): Promise<MedicalRecord> {
    try {
      const res = await apiClient.patch<MedicalRecord>(
        `/api/hospitals/records/${dto.recordId}/visibility`,
        dto
      );
      return normalizeMedicalRecord(res.data);
    } catch (err: unknown) {
      const msg = translateBackendError(err instanceof Error ? err.message : String(err));
      throw new ServiceUnavailableError(
        `PATCH /api/hospitals/records/${dto.recordId}/visibility — ${msg}`
      );
    }
  }

  async submitBirthNotification(
    req: SubmitHospitalBirthNotificationRequest
  ): Promise<ServiceRequestDto> {
    const p = req.payload;
    const requestDataJson: HospitalBirthCertificatePayload = {
      fatherNationalNumber: p.fatherNationalNumber.trim(),
      motherNationalNumber: p.motherNationalNumber.trim(),
      firstName: p.firstName.trim(),
      dateOfBirth: p.dateOfBirth,
      placeOfBirth: p.placeOfBirth.trim(),
      gender: p.gender,
      bloodGroup: p.bloodGroup,
      governorate: p.governorate.trim(),
      district: p.district.trim(),
      addressDetails: p.addressDetails.trim(),
      hospitalBranchId: p.hospitalBranchId,
      familyId: p.familyId,
      issuingBranchId: p.issuingBranchId,
      ...(p.issueDate ? { issueDate: p.issueDate } : {}),
    };

    return serviceRequestsService.createRequestOnBehalf({
      nationalNumber: requestDataJson.fatherNationalNumber,
      serviceTypeId: req.serviceTypeId,
      branchId: requestDataJson.issuingBranchId,
      requestDataJson,
    });
  }

  async submitDeathNotification(
    req: SubmitHospitalDeathNotificationRequest
  ): Promise<ServiceRequestDto> {
    const p = req.payload;
    const placeOfDeath = p.placeOfDeath?.trim();
    const causeOfDeath = p.causeOfDeath?.trim();
    const requestDataJson: HospitalDeathCertificatePayload = {
      nationalNumber: p.nationalNumber.trim(),
      hospitalBranchId: p.hospitalBranchId,
      issuingBranchId: p.issuingBranchId,
      deathDate: p.deathDate,
      ...(placeOfDeath ? { placeOfDeath } : {}),
      ...(causeOfDeath ? { causeOfDeath } : {}),
    };

    return serviceRequestsService.createRequestOnBehalf({
      nationalNumber: requestDataJson.nationalNumber,
      serviceTypeId: req.serviceTypeId,
      branchId: requestDataJson.issuingBranchId,
      requestDataJson,
    });
  }
}

export const hospitalService: IHospitalService = new HttpHospitalService();
