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
import {
  apiActivateCitizenAccount,
  apiGetCitizenAccountStatus,
  apiSuspendCitizenAccount,
  apiUnsuspendCitizenAccount,
} from "./authService";
import { filesService } from "./filesService";
import {
  buildCitizenCivilRecordFromSources,
  extractRawPersonFields,
  formatBloodGroupDisplay,
  mapNationalIdCardDto,
  mergeNationalIdCardDtos,
  normalizeGender,
  toRelativeUploadPath,
  tryFetchAllPersons,
  tryFetchBirthCertificates,
  tryFetchPassportHistory,
} from "./citizenMappers";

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
      : (dto as any).photoUrl
      ? filesService.getFullUrl((dto as any).photoUrl)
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

  private buildPersonsIndex(persons: any[] | null): {
    byId: Map<string, any>;
    byNid: Map<string, any>;
  } {
    const byId = new Map<string, any>();
    const byNid = new Map<string, any>();
    if (!Array.isArray(persons)) return { byId, byNid };
    for (const p of persons) {
      if (p?.id) byId.set(String(p.id).toLowerCase(), p);
      if (p?.nationalNumber) byNid.set(String(p.nationalNumber).trim(), p);
    }
    return { byId, byNid };
  }
  public async getNationalIdCards(): Promise<NationalIdCardDto[]> {
    const [cardsRes, persons] = await Promise.all([
      apiClient.get<any[]>("/api/v1/national-id-cards"),
      tryFetchAllPersons(),
    ]);
    const { byId, byNid } = this.buildPersonsIndex(persons);
    return (cardsRes.data ?? []).map((raw) => {
      const person =
        (raw?.personId ? byId.get(String(raw.personId).toLowerCase()) : undefined) ||
        (raw?.nationalNumber ? byNid.get(String(raw.nationalNumber).trim()) : undefined);
      return mapNationalIdCardDto(raw, person);
    });
  }

  public async getNationalIdCardById(id: string): Promise<NationalIdCardDto | null> {
    const [cardRes, persons] = await Promise.all([
      apiClient.get<any>(`/api/v1/national-id-cards/${encodeURIComponent(id)}`),
      tryFetchAllPersons(),
    ]);
    if (!cardRes.data) return null;
    const raw = cardRes.data;
    const { byId, byNid } = this.buildPersonsIndex(persons);
    const person =
      (raw?.personId ? byId.get(String(raw.personId).toLowerCase()) : undefined) ||
      (raw?.nationalNumber ? byNid.get(String(raw.nationalNumber).trim()) : undefined);
    return mapNationalIdCardDto(raw, person);
  }

  public async getNationalIdCardHistory(nationalNumber: string): Promise<NationalIdCardDto[]> {
    const nid = nationalNumber.trim();
    const [historyRes, persons] = await Promise.all([
      apiClient.get<any[]>(`/api/v1/national-id-cards/history/${encodeURIComponent(nid)}`),
      tryFetchAllPersons(),
    ]);
    const { byId, byNid } = this.buildPersonsIndex(persons);
    return (historyRes.data ?? []).map((raw) => {
      const person =
        (raw?.personId ? byId.get(String(raw.personId).toLowerCase()) : undefined) ||
        byNid.get(nid);
      return mapNationalIdCardDto(raw, person);
    });
  }

  public async issueNationalIdCard(command: IssueNationalIdCardCommand): Promise<NationalIdCardDto> {
    try {
      const payload: IssueNationalIdCardCommand = {
        ...command,
        photoUrl: toRelativeUploadPath(command.photoUrl),
      };
      const res = await apiClient.post<any>("/api/v1/national-id-cards", payload);
      return mapNationalIdCardDto(res.data);
    } catch (err: unknown) {
      throw new Error(translateBackendError(err instanceof Error ? err.message : String(err)));
    }
  }

  public async renewNationalIdCard(command: RenewNationalIdCardCommand): Promise<NationalIdCardDto> {
    try {
      const payload: RenewNationalIdCardCommand = {
        ...command,
        photoUrl: toRelativeUploadPath(command.photoUrl),
      };
      const res = await apiClient.post<any>("/api/v1/national-id-cards/renew", payload);
      return mapNationalIdCardDto(res.data);
    } catch (err: unknown) {
      throw new Error(translateBackendError(err instanceof Error ? err.message : String(err)));
    }
  }

  public async updatePersonData(command: UpdatePersonDataCommand): Promise<NationalIdCardDto> {
    try {
      const payload: UpdatePersonDataCommand = {
        ...command,
        photoUrl: toRelativeUploadPath(command.photoUrl),
      };
      const res = await apiClient.put<any>("/api/v1/national-id-cards/person-data", payload);
      if (res.data) {
        return mapNationalIdCardDto(res.data);
      }

      // Backend PUT /api/v1/national-id-cards/person-data returns 204 No Content.
      // Refresh the citizen's card history and merge updated fields so UI stays in sync.
      const history = await this.getNationalIdCardHistory(payload.nationalNumber).catch(() => []);
      const baseCard = history.find((c) => c.status === "Active") || history[0];
      return mapNationalIdCardDto(
        {
          ...(baseCard || {}),
          nationalNumber: payload.nationalNumber,
          firstName: payload.firstName,
          fatherName: payload.fatherName,
          grandfatherName: payload.grandfatherName,
          familyName: payload.familyName,
          fullName: `${payload.firstName} ${payload.fatherName} ${payload.grandfatherName} ${payload.familyName}`.trim(),
          dateOfBirth: payload.dateOfBirth,
          placeOfBirth: payload.placeOfBirth,
          maritalStatus: payload.maritalStatus,
          bloodGroup: payload.bloodGroup,
          governorate: payload.governorate,
          district: payload.district,
          addressDetails: payload.addressDetails,
          photoUrl: payload.photoUrl ?? baseCard?.rawPhotoUrl ?? baseCard?.photoUrl,
        }
      );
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

  /**
   * Comprehensive multi-source citizen lookup by National ID.
   * Combines `/api/v1/Person` (when accessible), `/api/v1/national-id-cards/history/{nid}`
   * (plus `/national-id-cards/{id}` when details are missing), `/api/v1/users-management/citizen-status/{nid}`,
   * `/api/v1/birth-certificates`, and `/api/v1/passports/history/{nid}` without injecting fake placeholders.
   */
  public async searchCitizenByNationalId(nationalNumber: string): Promise<CitizenCivilRecord | null> {
    const nid = nationalNumber?.trim();
    if (!nid) return null;

    try {
      const [persons, history, accountRes] = await Promise.all([
        tryFetchAllPersons(),
        this.getNationalIdCardHistory(nid).catch(() => []),
        apiGetCitizenAccountStatus(nid).catch(() => null),
      ]);

      const personRaw = Array.isArray(persons)
        ? persons.find((p) => String(p?.nationalNumber || "").trim() === nid) || null
        : null;

      let cardRaw: NationalIdCardDto | null =
        history.find((c) => c.status === "Active") || history[0] || null;

      const accountStatus =
        accountRes && accountRes.isSuccess && accountRes.data ? accountRes.data : null;

      // Secondary enrichment whenever any editable demographic field is missing
      const needsDemographics =
        !personRaw &&
        (!cardRaw?.firstName ||
          !cardRaw?.fatherName ||
          !cardRaw?.grandfatherName ||
          !cardRaw?.familyName ||
          !cardRaw?.dateOfBirth ||
          !cardRaw?.placeOfBirth ||
          !cardRaw?.governorate ||
          !cardRaw?.district ||
          !cardRaw?.addressDetails ||
          !cardRaw?.bloodGroup ||
          !cardRaw?.maritalStatus ||
          !cardRaw?.photoUrl);

      let birthCertRaw: any = null;
      let passportRaw: any = null;

      if (needsDemographics) {
        const [cardDetail, births, passports] = await Promise.all([
          cardRaw?.id ? this.getNationalIdCardById(cardRaw.id).catch(() => null) : Promise.resolve(null),
          tryFetchBirthCertificates(),
          tryFetchPassportHistory(nid),
        ]);

        if (cardDetail) {
          const mergedCard = mergeNationalIdCardDtos(cardRaw, cardDetail);
          cardRaw = personRaw ? mapNationalIdCardDto(mergedCard, personRaw) : mergedCard;
        }
        if (Array.isArray(births)) {
          birthCertRaw =
            births.find((b) => String(b?.childNationalNumber || "").trim() === nid) || null;
        }
        if (Array.isArray(passports) && passports.length > 0) {
          passportRaw = passports[0];
        }
      }

      return buildCitizenCivilRecordFromSources({
        nationalNumber: nid,
        personRaw,
        cardRaw,
        birthCertRaw,
        passportRaw,
        accountStatus,
      });
    } catch {
      return null;
    }
  }

  public async lookupCitizenFull(nationalNumber: string): Promise<CitizenCivilRecord | null> {
    return this.searchCitizenByNationalId(nationalNumber);
  }

  public async getAllCitizens(params?: CitizenFilterParams): Promise<PaginatedResponse<CitizenCivilRecord>> {
    const [cards, persons] = await Promise.all([
      this.getNationalIdCards().catch(() => []),
      tryFetchAllPersons(),
    ]);

    const personsByNid = new Map<string, any>();
    if (Array.isArray(persons)) {
      for (const p of persons) {
        if (p?.nationalNumber) personsByNid.set(String(p.nationalNumber).trim(), p);
      }
    }

    const seenNids = new Set<string>();
    let items: CitizenCivilRecord[] = [];

    for (const c of cards) {
      const nid = c.nationalNumber.trim();
      if (nid) seenNids.add(nid);
      const record = buildCitizenCivilRecordFromSources({
        nationalNumber: nid,
        personRaw: personsByNid.get(nid) || null,
        cardRaw: c,
      });
      if (record) items.push(record);
    }

    if (Array.isArray(persons)) {
      for (const p of persons) {
        const nid = String(p?.nationalNumber || "").trim();
        if (nid && seenNids.has(nid)) continue;
        const record = buildCitizenCivilRecordFromSources({
          nationalNumber: nid,
          personRaw: p,
        });
        if (record) items.push(record);
      }
    }

    if (params?.search) {
      const q = params.search.trim().toLowerCase();
      items = items.filter(
        (c) =>
          c.nationalNumber.includes(q) ||
          c.fullName.toLowerCase().includes(q) ||
          c.governorate.toLowerCase().includes(q)
      );
    }
    if (params?.governorate && params.governorate !== "all") {
      items = items.filter((c) => c.governorate === params.governorate);
    }
    if (params?.gender && params.gender !== "all") {
      items = items.filter((c) => c.gender === params.gender);
    }
    if (params?.accountStatus && params.accountStatus !== "all") {
      items = items.filter((c) => c.accountStatus === params.accountStatus);
    }

    const totalCount = items.length;
    const page = params?.page || 1;
    const pageSize = params?.pageSize || items.length || 10;
    const totalPages = Math.ceil(totalCount / pageSize) || 1;
    const startIndex = (page - 1) * pageSize;

    return {
      items: items.slice(startIndex, startIndex + pageSize),
      totalCount,
      page,
      pageSize,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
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

  private async unwrapVoidAccountAction(
    action: () => Promise<{ isSuccess: boolean; message?: string }>
  ): Promise<void> {
    try {
      const apiRes = await action();
      if (!apiRes.isSuccess) {
        throw new Error(translateBackendError(apiRes.message));
      }
    } catch (err: unknown) {
      throw new Error(translateBackendError(err instanceof Error ? err.message : String(err)));
    }
  }

  public async suspendAccount(nationalNumber: string, reason?: string): Promise<void> {
    return this.unwrapVoidAccountAction(() => apiSuspendCitizenAccount(nationalNumber, reason));
  }

  public async unsuspendAccount(nationalNumber: string): Promise<void> {
    return this.unwrapVoidAccountAction(() => apiUnsuspendCitizenAccount(nationalNumber));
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
      ...births.map((b) => {
        const extra = extractRawPersonFields(b);
        return {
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
          governorate: b.governorate || extra.governorate || "",
          district: b.district || extra.district || "",
          addressDetails: b.addressDetails || extra.addressDetails || "",
          gender: normalizeGender(b.gender),
          dateOfBirth: b.dateOfBirth,
          bloodType: formatBloodGroupDisplay(b.bloodGroup ?? b.bloodType),
          status: "Verified" as const,
          approvedByOfficer: "معتمد إلكترونياً",
          qrCodePayload: b.qrCodePayload ?? null,
          verificationUrl: b.verificationUrl ?? null,
        };
      }),
      ...deaths.map((d) => {
        const extra = extractRawPersonFields(d);
        return {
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
          governorate: d.governorate || extra.governorate || "",
          district: d.district || extra.district || "",
          addressDetails: d.addressDetails || extra.addressDetails || "",
          gender: normalizeGender(d.gender),
          dateOfBirth: d.dateOfBirth,
          bloodType: formatBloodGroupDisplay(d.bloodGroup ?? d.bloodType),
          causeOfDeath: d.causeOfDeath,
          status: "Verified" as const,
          approvedByOfficer: d.issuingBranchName || "معتمد إلكترونياً",
          qrCodePayload: d.qrCodePayload ?? null,
          verificationUrl: d.verificationUrl ?? null,
        };
      }),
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
