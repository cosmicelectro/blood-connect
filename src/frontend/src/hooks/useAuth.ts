import { useLocalDb } from "./useLocalDb";

const normalizeMobile = (mobile: string) => mobile.replace(/\D/g, "");

export function useAuth() {
  const {
    currentUser,
    setCurrentUser,
    registerUser,
    language,
    theme,
    setLanguage,
    setTheme,
    updatePassword: updateStoredPassword,
    adminChangeUserRole,
    verifyUser,
  } = useLocalDb();

  const loginWithCredentials = (email: string, password?: string) => {
    const normalizedEmail = email.trim().toLowerCase();
    const safeUsers = useLocalDb.getState().users || [];
    const user = safeUsers.find(
      (u) =>
        u &&
        typeof u.email === "string" &&
        u.email.toLowerCase() === normalizedEmail,
    );
    if (!user) {
      throw new Error("User not found. Please register a profile first.");
    }
    if (!password || user.password !== password) {
      throw new Error("Incorrect password. Please try again.");
    }
    setCurrentUser(user);
    return user;
  };

  const registerNewProfile = (
    email: string,
    mobile: string,
    name: string,
    role: "donor" | "shopkeeper" | "viewer",
    password?: string,
    locationData?: {
      bloodType?: string;
      division?: string;
      district?: string;
      subDistrict?: string;
      area?: string;
      lat?: number;
      lng?: number;
    },
  ) => {
    const safeUsers = useLocalDb.getState().users || [];
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedMobile = normalizeMobile(mobile);
    if (!normalizedMobile) {
      throw new Error("Mobile number is required.");
    }
    if (!password || password.length < 8) {
      throw new Error("Password must be at least 8 characters long.");
    }
    if (role === "donor" && !locationData?.bloodType) {
      throw new Error("Please select your blood type.");
    }
    const existing = safeUsers.find(
      (u) =>
        u &&
        typeof u.email === "string" &&
        (u.email.toLowerCase() === normalizedEmail ||
          normalizeMobile(u.mobile || "") === normalizedMobile),
    );
    if (existing) {
      throw new Error(
        "Email or mobile number already registered. Please login instead.",
      );
    }
    const newUser = registerUser(
      normalizedEmail,
      normalizedMobile,
      name,
      role,
      password,
    );

    // Create donor profile automatically if they signed up as a donor
    if (role === "donor") {
      const { addDonor } = useLocalDb.getState();
      const addressParts = [
        locationData?.area,
        locationData?.subDistrict,
        locationData?.district,
        locationData?.division,
      ].filter(Boolean);
      addDonor({
        id: newUser.id,
        name: newUser.name,
        bloodType: locationData!.bloodType!,
        phone: normalizedMobile,
        address: addressParts.join(", "),
        division: locationData?.division || "",
        district: locationData?.district || "",
        subDistrict: locationData?.subDistrict || "",
        area: locationData?.area || "",
        lat: locationData?.lat ?? 0,
        lng: locationData?.lng ?? 0,
      });
    }

    setCurrentUser(newUser);
    return newUser;
  };

  // Logout function to clear user session and refresh
  const logout = () => {
    setCurrentUser(null);
    // Hard refresh to home page to clear all UI dashboards
    window.location.href = "/";
  };

  const updatePassword = (oldPassword: string, newPassword: string) => {
    const user = useLocalDb.getState().currentUser;
    if (!user) {
      throw new Error("You must be logged in to change your password.");
    }
    if (user.password !== oldPassword) {
      throw new Error("Current password is incorrect.");
    }
    if (newPassword.length < 8) {
      throw new Error("Password must be at least 8 characters long.");
    }
    updateStoredPassword(user.id, newPassword);
    setCurrentUser({ ...user, password: newPassword });
  };

  return {
    currentUser,
    user: currentUser,
    identity: currentUser,
    principal: currentUser,
    role: currentUser?.role || null,
    isLoggedIn: !!currentUser,
    isLoading: false,
    language,
    theme,
    setLanguage,
    setTheme,
    login: () => {
      window.location.href = "/auth";
    },
    logout,
    loginWithCredentials,
    registerNewProfile,
    adminChangeUserRole,
    updatePassword,
    verifyUser,
    loginStatus: currentUser ? "success" : "idle",
  };
}
