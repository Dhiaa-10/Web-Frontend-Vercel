import { apiClient } from "./client";
import { translateBackendError } from "@/lib/utils/errorTranslator";
import { PaginatedResponse } from "@/types/api";
import {
  BirthCertificateDto,
  IssueBirthCertificateCommand,
  UpdateChildDataCommand,
  DeathCertificateDto,
  IssueDeathCertificateCommand,
  UpdateDeathCertificateCommand,
  NationalIdCardDto,
  IssueNationalIdCardCommand,
  RenewNationalIdCardCommand,
  UpdatePersonDataCommand,
  FamilySummaryDto,
  FamilyDto,
  CreateFamilyCardCommand,
  RenewFamilyCardCommand,
  AddWifeCommand,
  UpdateFamilyMemberStatusCommand,
  CivilRegistryMetrics,
  CitizenCivilRecord,
  CivilServiceRequest,
  VitalEvent,
  CitizenFilterParams,
  ServiceRequestFilterParams,
  VitalEventFilterParams,
  ActivateAccountDto,
  UpdateRequestStatusDto,
} from "@/types/civilRegistry";
import { serviceRequestsService } from "./serviceRequestsService";
import { ServiceRequestDto, RequestStatus, CreateServiceRequestCommand } from "@/types/serviceRequests";
import { apiActivateCitizenAccount, apiGetCitizenAccountStatus } from "./authService";
import { filesService } from "./filesService";

function mapBackendToCivilRequest(dto: ServiceRequestDto): CivilServiceRequest {
  const status: CivilServiceRequest["status"] =
    dto.status === "Pending"
      ? "Pending"
      : dto.status === "UnderReview"
      ? "UnderReview"
      : dto.status === "Approved"
      ? "Approved"
      : dto.status === "Rejected"
      ? "Rejected"
      : dto.status === "Issued"
      ? "Issued"
      : dto.status === "Cancelled"
      ? "Cancelled"
      : "Pending";

  let parsed: any = {};
  if (dto.requestDataJson) {
    try {
      parsed = JSON.parse(dto.requestDataJson);
    } catch {
      parsed = {};
    }
  }

  return {
    id: dto.id,
    requestNumber: dto.requestNumber,
    personId: dto.personId,
    personFullName: dto.personFullName || "",
    personNationalNumber: dto.nationalNumber || "",
    personPhoto: parsed.photoUrl
      ? filesService.getFullUrl(parsed.photoUrl)
      : (dto as any).personPhoto
      ? filesService.getFullUrl((dto as any).personPhoto)
      : "",
    serviceTypeId: dto.serviceTypeId,
    serviceName: dto.serviceTypeName || "خدمة السجل المدني",
    serviceCode: dto.serviceTypeCode || "CIV_SVC",
    branchId: dto.branchId,
    branchName: dto.branchName || "فرع السجل المدني",
    status,
    submissionDate: dto.submissionDate || dto.createdAt,
    completedDate: dto.completedDate || undefined,
    fee: parsed.fee ? Number(parsed.fee) : undefined,
    isPaid: parsed.isPaid ?? undefined,
    rejectionReason: dto.rejectionReason || undefined,
    officerNotes: dto.statusHistory?.[0]?.note || undefined,
    requestData: parsed,
    attachments: parsed.documentUrl
      ? [
          {
            name: "وثيقة إثبات الهوية / المرفقات الرسمية",
            fileUrl: filesService.getFullUrl(parsed.documentUrl),
            type: "pdf",
          },
        ]
      : [],
  };
}

class CivilRegistryService {
  public async getBirthCertificates(): Promise<BirthCertificateDto[]> {
    const res = await apiClient.get<BirthCertificateDto[]>("/api/v1/birth-certificates");
    return res.data ?? [];
  }

  public async getBirthCertificateById(id: string): Promise<BirthCertificateDto | null> {
    const res = await apiClient.get<BirthCertificateDto>(`/api/v1/birth-certificates/${id}`);
    return res.data ?? null;
  }

  public async getBirthCertificatesByFather(fatherNationalNumber: string): Promise<BirthCertificateDto[]> {
    const res = await apiClient.get<BirthCertificateDto[]>(`/api/v1/birth-certificates/father/${fatherNationalNumber}`);
    return res.data ?? [];
  }

  public async issueBirthCertificate(command: IssueBirthCertificateCommand): Promise<BirthCertificateDto> {
    if (!command.familyId && command.fatherNationalNumber) {
      try {
        const families = await this.getFamilies();
        const fatherFamily = families.find(
          (f) => f.headOfFamilyNationalNumber?.trim() === command.fatherNationalNumber.trim()
        );
        if (fatherFamily) {
          command.familyId = fatherFamily.id;
        }
      } catch (err) {
        console.warn("[CivilRegistryService] Failed to auto-lookup father family:", err);
      }
    }
    try {
      const res = await apiClient.post<BirthCertificateDto>("/api/v1/birth-certificates", command);
      return res.data!;
    } catch (err: unknown) {
      throw new Error(translateBackendError(err instanceof Error ? err.message : String(err)));
    }
  }

  public async updateChildData(command: UpdateChildDataCommand): Promise<void> {
    try {
      await apiClient.put("/api/v1/birth-certificates/child-data", command);
    } catch (err: unknown) {
      throw new Error(translateBackendError(err instanceof Error ? err.message : String(err)));
    }
  }

  public async getDeathCertificates(): Promise<DeathCertificateDto[]> {
    const res = await apiClient.get<DeathCertificateDto[]>("/api/v1/death-certificates");
    return res.data ?? [];
  }

  public async getDeathCertificateById(id: string): Promise<DeathCertificateDto | null> {
    const res = await apiClient.get<DeathCertificateDto>(`/api/v1/death-certificates/${id}`);
    return res.data ?? null;
  }

  public async issueDeathCertificate(command: IssueDeathCertificateCommand): Promise<DeathCertificateDto> {
    try {
      const res = await apiClient.post<DeathCertificateDto>("/api/v1/death-certificates", command);
      return res.data!;
    } catch (err: unknown) {
      throw new Error(translateBackendError(err instanceof Error ? err.message : String(err)));
    }
  }

  public async updateDeathCertificate(command: UpdateDeathCertificateCommand): Promise<void> {
    try {
      await apiClient.put("/api/v1/death-certificates", command);
    } catch (err: unknown) {
      throw new Error(translateBackendError(err instanceof Error ? err.message : String(err)));
    }
  }

  public async getNationalIdCards(): Promise<NationalIdCardDto[]> {
    const res = await apiClient.get<NationalIdCardDto[]>("/api/v1/national-id-cards");
    return res.data ?? [];
  }

  public async getNationalIdCardById(id: string): Promise<NationalIdCardDto | null> {
    const res = await apiClient.get<NationalIdCardDto>(`/api/v1/national-id-cards/${id}`);
    return res.data ?? null;
  }

  public async getNationalIdCardHistory(nationalNumber: string): Promise<NationalIdCardDto[]> {
    const res = await apiClient.get<NationalIdCardDto[]>(`/api/v1/national-id-cards/history/${nationalNumber}`);
    return res.data ?? [];
  }

  public async issueNationalIdCard(command: IssueNationalIdCardCommand): Promise<NationalIdCardDto> {
    try {
      const payload: IssueNationalIdCardCommand = {
        ...command,
        photoUrl: command.photoUrl?.trim() || undefined,
      };
      const res = await apiClient.post<NationalIdCardDto>("/api/v1/national-id-cards", payload);
      return res.data!;
    } catch (err: unknown) {
      throw new Error(translateBackendError(err instanceof Error ? err.message : String(err)));
    }
  }

  public async renewNationalIdCard(command: RenewNationalIdCardCommand): Promise<NationalIdCardDto> {
    try {
      const payload: RenewNationalIdCardCommand = {
        ...command,
        photoUrl: command.photoUrl?.trim() || undefined,
      };
      const res = await apiClient.post<NationalIdCardDto>("/api/v1/national-id-cards/renew", payload);
      return res.data!;
    } catch (err: unknown) {
      throw new Error(translateBackendError(err instanceof Error ? err.message : String(err)));
    }
  }

  public async updatePersonData(command: UpdatePersonDataCommand): Promise<NationalIdCardDto> {
    try {
      const payload: UpdatePersonDataCommand = {
        ...command,
        photoUrl: command.photoUrl?.trim() || undefined,
      };
      const res = await apiClient.put<NationalIdCardDto>("/api/v1/national-id-cards/person-data", payload);
      return res.data!;
    } catch (err: unknown) {
      throw new Error(translateBackendError(err instanceof Error ? err.message : String(err)));
    }
  }

  public async getFamilies(): Promise<FamilySummaryDto[]> {
    const res = await apiClient.get<FamilySummaryDto[]>("/api/v1/families");
    return res.data ?? [];
  }

  public async getFamilyById(id: string): Promise<FamilyDto | null> {
    const res = await apiClient.get<FamilyDto>(`/api/v1/families/${id}`);
    return res.data ?? null;
  }

  public async getFamilyHistory(familyNumber: string): Promise<FamilyDto[]> {
    const res = await apiClient.get<FamilyDto[]>(`/api/v1/families/history/${familyNumber}`);
    return res.data ?? [];
  }

  public async createFamilyCard(command: CreateFamilyCardCommand): Promise<FamilyDto> {
    try {
      const res = await apiClient.post<FamilyDto>("/api/v1/families", command);
      return res.data!;
    } catch (err: unknown) {
      throw new Error(translateBackendError(err instanceof Error ? err.message : String(err)));
    }
  }

  public async renewFamilyCard(command: RenewFamilyCardCommand): Promise<FamilyDto> {
    try {
      const res = await apiClient.post<FamilyDto>("/api/v1/families/renew", command);
      return res.data!;
    } catch (err: unknown) {
      throw new Error(translateBackendError(err instanceof Error ? err.message : String(err)));
    }
  }

  public async addWife(command: AddWifeCommand): Promise<FamilyDto> {
    try {
      const res = await apiClient.post<FamilyDto>("/api/v1/families/add-wife", command);
      return res.data!;
    } catch (err: unknown) {
      throw new Error(translateBackendError(err instanceof Error ? err.message : String(err)));
    }
  }

  public async updateFamilyMemberStatus(command: UpdateFamilyMemberStatusCommand): Promise<void> {
    try {
      await apiClient.put("/api/v1/families/members/status", command);
    } catch (err: unknown) {
      throw new Error(translateBackendError(err instanceof Error ? err.message : String(err)));
    }
  }

  public async getDashboardMetrics(): Promise<CivilRegistryMetrics> {
    try {
      const [cards, births, deaths, branchRequests] = await Promise.all([
        this.getNationalIdCards().catch(() => []),
        this.getBirthCertificates().catch(() => []),
        this.getDeathCertificates().catch(() => []),
        serviceRequestsService.getBranchServiceRequests({ pageSize: 50 }).catch(() => ({ items: [] })),
      ]);

      const totalActiveCards = cards.filter((c) => c.status === "Active" || !c.status).length;
      const totalBirths = births.length;
      const totalDeaths = deaths.length;
      const pendingRequests = (branchRequests.items || []).filter(
        (r) => r.status === "Pending" || r.status === "UnderReview"
      ).length;
      const totalRegisteredCitizens = totalActiveCards + totalBirths;

      return {
        totalRegisteredCitizens,
        pendingActivationsCount: pendingRequests,
        processedTodayCount: totalActiveCards,
        vitalEventsThisMonthCount: totalBirths + totalDeaths,
        activeCivilOfficersCount: 0,
        biometricAccuracyPercentage: 100,
      };
    } catch {
      return {
        totalRegisteredCitizens: 0,
        pendingActivationsCount: 0,
        processedTodayCount: 0,
        vitalEventsThisMonthCount: 0,
        activeCivilOfficersCount: 0,
        biometricAccuracyPercentage: 100,
      };
    }
  }

  public async searchCitizenByNationalId(nationalNumber: string): Promise<CitizenCivilRecord | null> {
    try {
      const history = await this.getNationalIdCardHistory(nationalNumber);
      if (history.length > 0) {
        const card = history[0];
        const names = card.fullName ? card.fullName.trim().split(/\s+/) : [];
        return {
          id: card.personId,
          nationalNumber: card.nationalNumber,
          firstName: names[0] || "",
          fatherName: names[1] || "",
          grandfatherName: names[2] || "",
          familyName: names.length > 3 ? names.slice(3).join(" ") : names[names.length - 1] || "",
          fullName: card.fullName,
          motherName: "",
          dateOfBirth: card.dateOfBirth || "—",
          placeOfBirth: card.placeOfBirth || "—",
          gender: (card.gender as any) || "Male",
          nationality: card.nationality || "يمني",
          maritalStatus: (card.maritalStatus as any) || "Single",
          bloodType: card.bloodGroup || "",
          governorate: card.governorate || "—",
          district: card.district || "—",
          addressDetails: card.addressDetails || "",
          photoUrl: card.photoUrl ? filesService.getFullUrl(card.photoUrl) : "",
          photoUpdatedAt: card.photoUpdatedAt,
          personStatus: "Active",
          accountStatus: "PendingActivation",
          phoneNumber: "",
          email: "",
          biometricRegistered: true,
          idCardIssueDate: card.issueDate,
          idCardExpiryDate: card.expiryDate,
          qrPayload: card.qrCodePayload || undefined,
          verificationUrl: card.verificationUrl ?? null,
          createdAt: card.createdAt,
        };
      }
      return null;
    } catch {
      return null;
    }
  }

  public async getAllCitizens(params?: CitizenFilterParams): Promise<PaginatedResponse<CitizenCivilRecord>> {
    const cards = await this.getNationalIdCards().catch(() => []);
    const items: CitizenCivilRecord[] = cards.map((c) => ({
      id: c.personId,
      nationalNumber: c.nationalNumber,
      firstName: c.fullName.split(" ")[0] || "",
      fatherName: c.fullName.split(" ")[1] || "",
      grandfatherName: c.fullName.split(" ")[2] || "",
      familyName: c.fullName.split(" ")[3] || "",
      fullName: c.fullName,
      motherName: "",
      dateOfBirth: c.dateOfBirth || "—",
      placeOfBirth: c.placeOfBirth || "—",
      gender: (c.gender as any) || "Male",
      nationality: c.nationality || "يمني",
      maritalStatus: (c.maritalStatus as any) || "Single",
      bloodType: c.bloodGroup || "",
      governorate: c.governorate || "—",
      district: c.district || "—",
      addressDetails: c.addressDetails || "",
      photoUrl: c.photoUrl ? filesService.getFullUrl(c.photoUrl) : "",
      photoUpdatedAt: c.photoUpdatedAt,
      personStatus: "Active",
      accountStatus: "Active",
      phoneNumber: "",
      email: "",
      biometricRegistered: true,
      idCardIssueDate: c.issueDate,
      idCardExpiryDate: c.expiryDate,
      qrPayload: c.qrCodePayload || undefined,
      verificationUrl: c.verificationUrl ?? null,
      createdAt: c.createdAt,
    }));

    return {
      items,
      totalCount: items.length,
      page: 1,
      pageSize: items.length || 10,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    };
  }

  public async activateAccount(dto: ActivateAccountDto): Promise<{ success: boolean; message: string; citizen: CitizenCivilRecord }> {
    const apiRes = await apiActivateCitizenAccount(dto.nationalNumber);
    const c = await this.searchCitizenByNationalId(dto.nationalNumber);
    if (c) {
      c.accountStatus = "Active";
    }
    return {
      success: apiRes.isSuccess,
      message: apiRes.isSuccess
        ? apiRes.message || "تم التحقق وتفعيل الحساب الرقمي للمواطن بنجاح."
        : translateBackendError(apiRes.message),
      citizen: c || ({} as CitizenCivilRecord),
    };
  }

  public async getCitizenAccountStatus(nationalNumber: string) {
    return apiGetCitizenAccountStatus(nationalNumber);
  }

  public async rejectActivation(_nationalNumber: string, _reason: string): Promise<{ success: boolean; message: string }> {
    throw new Error("رفض أو تعليق حسابات المواطنين غير مدعوم من نقطة النهاية الحالية للخادم؛ يرجى مراجعة المشرف العام.");
  }

  public async getServiceRequests(params?: ServiceRequestFilterParams): Promise<PaginatedResponse<CivilServiceRequest>> {
    try {
      const backendRes = await serviceRequestsService.getBranchServiceRequests({
        status: params?.status === "all" ? undefined : (params?.status as RequestStatus),
        searchKeyword: params?.search,
        pageNumber: params?.page || 1,
        pageSize: params?.pageSize || 20,
      });

      if (backendRes.items && backendRes.items.length > 0) {
        let mapped = backendRes.items.map(mapBackendToCivilRequest);

        if (params?.serviceCode && params.serviceCode !== "all") {
          mapped = mapped.filter((r) => r.serviceCode === params.serviceCode);
        }

        return {
          items: mapped,
          totalCount: backendRes.totalCount,
          page: backendRes.pageIndex,
          pageSize: params?.pageSize || 20,
          totalPages: backendRes.totalPages,
          hasNextPage: backendRes.hasNextPage,
          hasPreviousPage: backendRes.hasPreviousPage,
        };
      }
      return {
        items: [],
        totalCount: 0,
        page: backendRes.pageIndex || 1,
        pageSize: params?.pageSize || 20,
        totalPages: 0,
        hasNextPage: false,
        hasPreviousPage: false,
      };
    } catch (err) {
      console.warn("[CivilRegistryService] Backend requests failed:", err);
      return {
        items: [],
        totalCount: 0,
        page: 1,
        pageSize: params?.pageSize || 20,
        totalPages: 0,
        hasNextPage: false,
        hasPreviousPage: false,
      };
    }
  }

  public async updateRequestStatus(dto: UpdateRequestStatusDto): Promise<CivilServiceRequest> {
    const isGuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(dto.requestId);
    if (!isGuid) {
      throw new Error("معرّف الطلب غير صالح لتحديث الحالة في الخادم.");
    }

    try {
      const backendStatus =
        dto.status === "Approved"
          ? "Approved"
          : dto.status === "Rejected"
          ? "Rejected"
          : dto.status === "UnderReview"
          ? "UnderReview"
          : dto.status === "Issued" || dto.status === "Completed"
          ? "Issued"
          : "Pending";

      const updated = await serviceRequestsService.changeRequestStatus({
        serviceRequestId: dto.requestId,
        newStatus: backendStatus,
        note: dto.officerNotes,
        rejectionReason: dto.rejectionReason,
      });

      return mapBackendToCivilRequest(updated);
    } catch (err) {
      console.error("[CivilRegistryService] changeRequestStatus error:", err);
      throw new Error(translateBackendError(err instanceof Error ? err.message : String(err)));
    }
  }

  public async cancelRequest(requestId: string, reason?: string): Promise<CivilServiceRequest> {
    const isGuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(requestId);
    if (!isGuid) {
      throw new Error("معرّف الطلب غير صالح لإلغاء الطلب في الخادم.");
    }

    try {
      const updated = await serviceRequestsService.cancelRequestOnBehalf({
        serviceRequestId: requestId,
        reason,
      });

      return mapBackendToCivilRequest(updated);
    } catch (err) {
      console.error("[CivilRegistryService] cancelRequest error:", err);
      throw new Error(translateBackendError(err instanceof Error ? err.message : String(err)));
    }
  }

  public async createRequest(command: CreateServiceRequestCommand): Promise<CivilServiceRequest> {
    const res = await serviceRequestsService.createRequestOnBehalf(command);
    return mapBackendToCivilRequest(res);
  }

  public async getVitalEvents(params?: VitalEventFilterParams): Promise<PaginatedResponse<VitalEvent>> {
    const [births, deaths] = await Promise.all([
      this.getBirthCertificates().catch(() => []),
      this.getDeathCertificates().catch(() => []),
    ]);

    const items: VitalEvent[] = [
      ...births.map((b) => ({
        id: b.id,
        eventType: "Birth" as const,
        certificateNumber: b.certificateNumber,
        registrationDate: b.issueDate,
        eventDate: b.dateOfBirth,
        subjectName: b.childFullName,
        subjectNationalNumber: b.childNationalNumber,
        fatherName: b.fatherFullName,
        motherName: b.motherFullName,
        hospitalName: b.hospitalName,
        hospitalBranchId: b.hospitalBranchId,
        placeOfEvent: b.placeOfBirth,
        governorate: "—",
        district: "—",
        status: "Verified" as const,
        approvedByOfficer: "معتمد إلكترونياً",
        qrCodePayload: b.qrCodePayload ?? null,
        verificationUrl: b.verificationUrl ?? null,
      })),
      ...deaths.map((d) => ({
        id: d.id,
        eventType: "Death" as const,
        certificateNumber: d.certificateNumber,
        registrationDate: d.issueDate,
        eventDate: d.deathDate,
        subjectName: d.fullName,
        subjectNationalNumber: d.nationalNumber,
        hospitalName: d.hospitalName,
        hospitalBranchId: d.hospitalBranchId,
        issuingBranchId: d.issuingBranchId,
        placeOfEvent: d.placeOfDeath || "",
        governorate: "—",
        district: "—",
        causeOfDeath: d.causeOfDeath,
        status: "Verified" as const,
        approvedByOfficer: d.issuingBranchName || "معتمد إلكترونياً",
        qrCodePayload: d.qrCodePayload ?? null,
        verificationUrl: d.verificationUrl ?? null,
      })),
    ];

    return {
      items,
      totalCount: items.length,
      page: 1,
      pageSize: items.length || 10,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    };
  }
}

export const civilRegistryService = new CivilRegistryService();
