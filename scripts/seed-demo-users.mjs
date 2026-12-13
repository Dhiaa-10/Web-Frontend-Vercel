/**
 * Creates local demo users via the Huwiyati backend API and assigns them as
 * Employees or Admins in their respective branches.
 *
 * Usage:
 *   node scripts/seed-demo-users.mjs
 *
 * Optional environment variables:
 *   BACKEND_API_URL  Backend base URL (default: http://localhost:5237)
 *   SEED_PASSWORD    Password for seeded accounts (default: Password123)
 */

const BASE = (process.env.BACKEND_API_URL || "http://localhost:5237").replace(/\/+$/, "");
const PASSWORD = process.env.SEED_PASSWORD || "Password123";

// Branch IDs matching backend DbInitializer.cs
const BRANCHES = {
  civilRegistrySanaa: "018f7d9a-2000-7000-8000-000000000001",
  civilRegistryAden: "018f7d9a-2000-7000-8000-000000000002",
  hospitalThawra: "018f7d9a-2000-7000-8000-000000000003",
  hospitalJumhuri: "018f7d9a-2000-7000-8000-000000000004",
  immigrationSanaa: "018f7d9a-2000-7000-8000-000000000005",
};

// The backend register endpoint links to an existing Person by NationalNumber.
// Numbers reserved by DbInitializer.cs seed data:
//   01011135650: SuperAdmin (مصعب النجري)
//   01011135651: Civil Registry Admin (أحمد المدير)
//   01011131317: Civil Registry Employee (سارة السالمي)
const USERS_TO_CREATE = [
  // Admins
  {
    label: "أدمن الأحوال المدنية - صنعاء",
    nationalNumber: "01011135651",
    email: "admin.civil@huwiyati.com",
    phone: "770000002",
    dob: "1990-04-10",
    role: "ADMIN",
    branchId: BRANCHES.civilRegistrySanaa,
    alreadySeeded: true,
  },
  {
    label: "أدمن المستشفيات",
    nationalNumber: "01011200001",
    email: "admin.hospital@huwiyati.com",
    phone: "770100001",
    dob: "1988-03-15",
    role: "ADMIN",
    branchId: BRANCHES.hospitalThawra,
  },
  {
    label: "أدمن الجوازات",
    nationalNumber: "01011200002",
    email: "admin.passports@huwiyati.com",
    phone: "770100002",
    dob: "1985-07-22",
    role: "ADMIN",
    branchId: BRANCHES.immigrationSanaa,
  },
  {
    label: "أدمن المرور",
    nationalNumber: "01011200003",
    email: "admin.traffic@huwiyati.com",
    phone: "770100003",
    dob: "1983-11-05",
    role: "ADMIN",
    branchId: null, // Traffic has no branch in backend seed; skip assignment
  },

  // Employees
  {
    label: "موظف الأحوال المدنية",
    nationalNumber: "01011131317",
    email: "employee@huwiyati.com",
    phone: "770000003",
    dob: "1998-05-20",
    role: "EMPLOYEE",
    branchId: BRANCHES.civilRegistrySanaa,
    alreadySeeded: true,
  },
  {
    label: "موظف المستشفيات",
    nationalNumber: "01011200004",
    email: "emp.hospital@huwiyati.com",
    phone: "770100004",
    dob: "2000-02-14",
    role: "EMPLOYEE",
    branchId: BRANCHES.hospitalThawra,
  },
  {
    label: "موظف الجوازات",
    nationalNumber: "01011200005",
    email: "emp.passports@huwiyati.com",
    phone: "770100005",
    dob: "1997-09-30",
    role: "EMPLOYEE",
    branchId: BRANCHES.immigrationSanaa,
  },
  {
    label: "موظف المرور",
    nationalNumber: "01011200006",
    email: "emp.traffic@huwiyati.com",
    phone: "770100006",
    dob: "1996-06-18",
    role: "EMPLOYEE",
    branchId: null, // Traffic has no branch in backend seed; skip assignment
  },
];

async function apiPost(path, body, token = null) {
  const headers = { "Content-Type": "application/json", Accept: "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  return res.json();
}

function decodeRoles(token) {
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64").toString());
    const claim =
      payload["http://schemas.microsoft.com/ws/2008/06/identity/claims/role"] ||
      payload["role"] ||
      payload["roles"];
    if (!claim) return [];
    return Array.isArray(claim) ? claim : [claim];
  } catch (err) {
    console.warn("  WARN: Failed to decode JWT roles:", err instanceof Error ? err.message : err);
    return [];
  }
}

async function main() {
  console.log(`Huwiyati Demo Users Seeder (${BASE})\n`);

  console.log("[1/4] Logging in as SuperAdmin (01011135650)...");
  const superAdminLogin = await apiPost("/api/v1/Account/login", {
    nationalNumber: "01011135650",
    password: PASSWORD,
    deviceIdentifier: "test-trusted-device-01011135650",
    deviceName: "Seeder Script",
    operatingSystem: "Node.js",
  });

  if (!superAdminLogin.isSuccess || !superAdminLogin.data?.accessToken) {
    console.error("ERR: SuperAdmin login failed:", superAdminLogin.message);
    console.log("Make sure the backend is running and seed data is applied.\n");
    process.exit(1);
  }

  const superAdminToken = superAdminLogin.data.accessToken;
  const superAdminRoles = decodeRoles(superAdminToken);
  console.log(`  OK: Logged in as SuperAdmin. Token roles: [${superAdminRoles.join(", ")}]\n`);

  console.log("[2/4] Registering new users...");

  for (const u of USERS_TO_CREATE) {
    if (u.alreadySeeded) {
      console.log(`  SKIP: ${u.label} (${u.nationalNumber}) is already seeded.`);
      continue;
    }

    process.stdout.write(`  Registering ${u.label} (${u.nationalNumber})... `);
    const regRes = await apiPost("/api/v1/Account/register", {
      nationalNumber: u.nationalNumber,
      dateOfBirth: u.dob,
      phoneNumber: u.phone,
      email: u.email,
      password: PASSWORD,
    });

    if (regRes.isSuccess) {
      // Registration assigns Citizen role; in dev mode the backend activates accounts without email OTP.
      console.log(`OK: Created (userId: ${regRes.data?.userId ?? "N/A"})`);
    } else if (
      regRes.message?.toLowerCase().includes("already") ||
      regRes.message?.toLowerCase().includes("exist") ||
      regRes.statusCode === 409 ||
      regRes.statusCode === 400
    ) {
      console.log("WARN: Already exists, continuing.");
    } else {
      // Fails if NationalNumber does not exist yet in the backend Persons table.
      console.log(`ERR: Failed: ${regRes.message}`);
    }
  }

  console.log("");

  console.log("[3/4] Assigning Employees via Admin token (01011135651)...");

  const adminLogin = await apiPost("/api/v1/Account/login", {
    nationalNumber: "01011135651",
    password: PASSWORD,
    deviceIdentifier: "test-trusted-device-01011135651",
    deviceName: "Seeder Script",
    operatingSystem: "Node.js",
  });

  let adminToken = null;
  if (adminLogin.isSuccess && adminLogin.data?.accessToken) {
    adminToken = adminLogin.data.accessToken;
    const adminRoles = decodeRoles(adminToken);
    console.log(`  OK: Admin logged in. Token roles: [${adminRoles.join(", ")}]`);
  } else {
    console.log(`  ERR: Admin login failed: ${adminLogin.message}`);
    console.log("  Skipping employee assignment step.\n");
  }

  if (adminToken) {
    const employees = USERS_TO_CREATE.filter((u) => u.role === "EMPLOYEE" && !u.alreadySeeded && u.branchId);
    for (const emp of employees) {
      process.stdout.write(`  Assigning Employee ${emp.label} (${emp.nationalNumber})... `);
      const assignRes = await apiPost(
        "/api/v1/Employees",
        { nationalNumber: emp.nationalNumber },
        adminToken
      );

      if (assignRes.isSuccess) {
        console.log(`OK: Assigned as Employee (empNo: ${assignRes.data?.employeeNumber ?? "N/A"})`);
      } else {
        console.log(`WARN: ${assignRes.message ?? "Failed"}`);
      }
    }
  }

  console.log("");

  console.log("[4/4] Assigning Admins via SuperAdmin token...");
  const admins = USERS_TO_CREATE.filter((u) => u.role === "ADMIN" && !u.alreadySeeded && u.branchId);

  for (const adm of admins) {
    process.stdout.write(`  Assigning Admin ${adm.label} (${adm.nationalNumber})... `);
    const assignRes = await apiPost(
      "/api/v1/Admins",
      {
        nationalNumber: adm.nationalNumber,
        branchId: adm.branchId,
      },
      superAdminToken
    );

    if (assignRes.isSuccess) {
      console.log("OK: Assigned as Admin");
    } else {
      console.log(`WARN: ${assignRes.message ?? "Failed"}`);
    }
  }

  console.log("\nSeeded Accounts Summary\n");

  const summaryRows = [
    { role: "SUPER_ADMIN", label: "المشرف العام", nn: "01011135650", name: "مصعب محمد أحمد ناشر النجري" },
    { role: "ADMIN", label: "أدمن الأحوال المدنية", nn: "01011135651", name: "أحمد محمود علي المدير" },
    { role: "ADMIN", label: "أدمن المستشفيات", nn: "01011200001", name: "يوسف حمود عبده المخلافي" },
    { role: "ADMIN", label: "أدمن الجوازات", nn: "01011200002", name: "وليد ناجي محمد القباطي" },
    { role: "ADMIN", label: "أدمن المرور", nn: "01011200003", name: "عمر فارع سالم الحمادي" },
    { role: "EMPLOYEE", label: "موظف الأحوال المدنية", nn: "01011131317", name: "سارة عبد المجيد محمد السالمي" },
    { role: "EMPLOYEE", label: "موظف المستشفيات", nn: "01011200004", name: "ريم طارق عبد الله الدهمشي" },
    { role: "EMPLOYEE", label: "موظف الجوازات", nn: "01011200005", name: "باسل أمين خالد الشرعبي" },
    { role: "EMPLOYEE", label: "موظف المرور", nn: "01011200006", name: "منصور علي حسن الشوكاني" },
  ];

  for (const r of summaryRows) {
    console.log(`  [${r.role.padEnd(11)}]  ${r.label.padEnd(30)}  ${r.nn}  ${r.name}`);
  }

  console.log(`\nPassword for all accounts: ${PASSWORD}`);
  console.log("Done.\n");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
