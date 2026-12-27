import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  Droplets,
  Eye,
  EyeOff,
  Heart,
  Loader2,
  LocateFixed,
  Lock,
  Mail,
  ShieldAlert,
  Store,
  User,
  UserCheck,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { BLOOD_TYPES } from "../types";
import {
  DISTRICTS_BY_DIVISION,
  DIVISIONS,
  SUBDISTRICTS_BY_DISTRICT,
} from "../data/locationData";
import { useAuth } from "../hooks/useAuth";
import { useLocalDb } from "../hooks/useLocalDb";
import {
  getLastSharedStateError,
  loadSharedState,
  saveSharedState,
  toSharedSnapshot,
} from "../lib/remoteStore";

export function AuthPage() {
  const navigate = useNavigate();
  const {
    loginWithCredentials,
    registerNewProfile,
  } = useAuth();
  const { t } = useTranslation();

  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<"donor" | "shopkeeper" | "viewer">("viewer");
  const [bloodType, setBloodType] = useState("");
  const [isSignUp, setIsSignUp] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formMessage, setFormMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  const [division, setDivision] = useState("");
  const [district, setDistrict] = useState("");
  const [subDistrict, setSubDistrict] = useState("");
  const [area, setArea] = useState("");
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [detectingLocation, setDetectingLocation] = useState(false);

  const detectLocation = () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation not supported.");
      return;
    }
    setDetectingLocation(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude);
        setLng(pos.coords.longitude);
        toast.success("Location detected!");
        setDetectingLocation(false);
      },
      () => {
        toast.error("Failed to get location. Allow permission.");
        setDetectingLocation(false);
      },
      { timeout: 10000 },
    );
  };

  const rolePath = (userRole: string) => {
    if (userRole === "admin") return "/admin";
    if (userRole === "donor") return "/donor";
    if (userRole === "shopkeeper") return "/shopkeeper";
    return "/";
  };

  const showError = (message: string) => {
    setFormMessage({ type: "error", text: message });
    toast.error(message);
  };

  const refreshSharedState = async () => {
    const record = await loadSharedState();
    if (record) {
      useLocalDb.getState().replaceSharedState(record.snapshot);
      return true;
    }

    const syncError = getLastSharedStateError();
    if (syncError) {
      toast.warning(
        "Shared database is offline. Continuing with local data.",
      );
      return true;
    }

    return true;
  };

  const saveCurrentSharedState = async () => {
    const saved = await saveSharedState(
      toSharedSnapshot(useLocalDb.getState()),
    );
    if (saved) return true;

    toast.warning(
      "Shared database is offline. Changes were saved locally.",
    );
    return true;
  };

  const submitCredentials = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setFormMessage(null);
    const trimmedEmail = email.trim();
    const trimmedMobile = mobile.trim();
    const trimmedName = name.trim();

    if (!trimmedEmail || !password) {
      showError("Email and password are required.");
      setIsSubmitting(false);
      return;
    }

    try {
      const syncReady = await refreshSharedState();
      if (!syncReady) return;

      if (isSignUp) {
        const previousSharedState = toSharedSnapshot(useLocalDb.getState());
        if (!trimmedName) {
          showError("Full name is required.");
          return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
          showError("Enter a valid email address.");
          return;
        }
        if (!trimmedMobile) {
          showError("Mobile number is required.");
          return;
        }
        if (trimmedMobile.replace(/\D/g, "").length < 10) {
          showError("Enter a valid mobile number.");
          return;
        }
        if (password.length < 8) {
          showError("Password must be at least 8 characters long.");
          return;
        }
        if (password !== confirmPassword) {
          showError("Passwords do not match.");
          return;
        }
        if (role === "donor" && !bloodType) {
          showError("Please select your blood type.");
          return;
        }
        if (role === "donor" && (lat === null || lng === null)) {
          showError(
            "Please tap Locate Me and allow location access before registering as a donor.",
          );
          return;
        }
        const userObj = registerNewProfile(
          trimmedEmail,
          trimmedMobile,
          trimmedName,
          role,
          password,
          {
            bloodType,
            division,
            district,
            subDistrict,
            area,
            lat: lat ?? undefined,
            lng: lng ?? undefined,
          },
        );

        const saved = await saveCurrentSharedState();
        if (!saved) {
          useLocalDb.getState().replaceSharedState(previousSharedState);
          useLocalDb.getState().setCurrentUser(null);
          return;
        }

        const message = `Success! Registered and logged in as ${userObj.name}`;
        setFormMessage({ type: "success", text: message });
        toast.success(message);
        navigate({ to: rolePath(userObj.role) });
      } else {
        const userObj = loginWithCredentials(trimmedEmail, password);
        const message = `Success! Logged in as ${userObj.name} (${userObj.role})`;
        setFormMessage({ type: "success", text: message });
        toast.success(message);
        navigate({ to: rolePath(userObj.role) });
      }
    } catch (err: any) {
      showError(err.message || "Authentication failed");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCredentialsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitCredentials();
  };

  return (
    <div
      className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-muted/40 p-4"
      data-ocid="auth.page"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-border bg-card shadow-xl animate-in fade-in zoom-in-95 duration-300">
        {/* Top Accent Bar */}
        <div className="h-1.5 w-full bg-primary" />

        <div className="p-8">
          {/* Logo & Heading */}
          <div className="mb-6 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10">
              <Droplets className="h-7 w-7 text-primary animate-pulse" />
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight">
              {isSignUp ? t("register") : t("login")}
            </h1>
            <p className="text-sm text-muted-foreground mt-1.5">
              {t("welcomeDesc")}
            </p>
          </div>

          {/* Separate Registration vs Login Flow */}
          <div className="flex bg-muted p-1 rounded-lg mb-6">
            <button
              type="button"
              onClick={() => {
                setIsSignUp(false);
                setFormMessage(null);
              }}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-all ${
                !isSignUp
                  ? "bg-card shadow-sm text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t("login")}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsSignUp(true);
                setFormMessage(null);
              }}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-all ${
                isSignUp
                  ? "bg-card shadow-sm text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t("register")}
            </button>
          </div>

          {/* Role Picker Section (Signup only - restricts admin!) */}
          {isSignUp && (
            <div className="mb-6 animate-in slide-in-from-top-1">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-2 block text-center">
                Select Sign Up Profile Type
              </Label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  {
                    type: "viewer",
                    label: t("roleViewer"),
                    icon: User,
                    activeBg:
                      "border-emerald-500 bg-emerald-50/10 text-emerald-600 dark:text-emerald-400",
                  },
                  {
                    type: "donor",
                    label: t("roleDonor"),
                    icon: Heart,
                    activeBg: "border-primary bg-primary/5 text-primary",
                  },
                  {
                    type: "shopkeeper",
                    label: t("roleShopkeeper"),
                    icon: Store,
                    activeBg:
                      "border-blue-500 bg-blue-50/10 text-blue-600 dark:text-blue-400",
                  },
                ].map((item) => {
                  const IconComponent = item.icon;
                  const isSelected = role === item.type;
                  return (
                    <button
                      key={item.type}
                      type="button"
                      onClick={() => setRole(item.type as any)}
                      className={`flex flex-col items-center justify-center rounded-xl border p-2 text-center transition-all gap-1.5 ${
                        isSelected
                          ? `${item.activeBg} border-2 shadow-sm`
                          : "border-border bg-card text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      <IconComponent className="h-4 w-4" />
                      <span className="text-[10px] font-bold truncate max-w-full">
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Credentials Email & Password Form */}
          <form
            onSubmit={handleCredentialsSubmit}
            className="space-y-4"
            noValidate
          >
            {isSignUp && (
              <div className="space-y-1.5 animate-in slide-in-from-top-1">
                <Label htmlFor="reg-name">{t("fullName")}</Label>
                <div className="relative">
                  <UserCheck className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="reg-name"
                    placeholder="Rahul Ahmed"
                    className="pl-9"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="email">{t("email")}</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  placeholder="name@example.com"
                  className="pl-9"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            {isSignUp && (
              <div className="space-y-1.5 animate-in slide-in-from-top-1">
                <Label htmlFor="mobile">Mobile Number</Label>
                <Input
                  id="mobile"
                  type="tel"
                  placeholder="01700000000"
                  required
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="password">{t("password")}</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  className="pl-9"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-2.5 text-muted-foreground"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {isSignUp && (
              <div className="space-y-1.5 animate-in slide-in-from-top-1">
                <Label htmlFor="confirm-password">{t("confirmPass")}</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="confirm-password"
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    className="pl-9"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-muted-foreground"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            )}

            {isSignUp && (
              <>
                {role === "donor" && (
                  <div className="space-y-1.5">
                    <Label htmlFor="reg-blood-type">Blood Type *</Label>
                    <Select
                      value={bloodType}
                      onValueChange={(value) => setBloodType(value)}
                    >
                      <SelectTrigger id="reg-blood-type" className="w-full">
                        <SelectValue placeholder="Select Blood Type" />
                      </SelectTrigger>
                      <SelectContent>
                        {BLOOD_TYPES.map((bt) => (
                          <SelectItem key={bt} value={bt}>
                            {bt}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <Label htmlFor="edit-division">Division</Label>
                <Select
                  value={division}
                  onValueChange={(value) => {
                    setDivision(value);
                    setDistrict("");
                    setSubDistrict("");
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select Division" />
                  </SelectTrigger>
                  <SelectContent>
                    {DIVISIONS.map((div) => (
                      <SelectItem key={div} value={div}>
                        {div}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Label htmlFor="edit-district">District</Label>
                <Select
                  value={district}
                  onValueChange={(value) => {
                    setDistrict(value);
                    setSubDistrict("");
                  }}
                  disabled={!division}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select District" />
                  </SelectTrigger>
                  <SelectContent>
                    {(DISTRICTS_BY_DIVISION[division] || []).map((dist) => (
                      <SelectItem key={dist} value={dist}>
                        {dist}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Label htmlFor="edit-subDistrict">Sub-district / Upazila</Label>
                <Select
                  value={subDistrict}
                  onValueChange={(value) => setSubDistrict(value)}
                  disabled={!district}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select Sub-district" />
                  </SelectTrigger>
                  <SelectContent>
                    {(SUBDISTRICTS_BY_DISTRICT[district] || []).map((sub) => (
                      <SelectItem key={sub} value={sub}>
                        {sub}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Label htmlFor="edit-area">Area / Ward</Label>
                <Input
                  id="edit-area"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder="Road, village, ward, or neighborhood"
                />
                {role === "donor" && (
                  <div className="space-y-2">
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full gap-2"
                      onClick={detectLocation}
                      disabled={detectingLocation}
                    >
                      {detectingLocation ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <LocateFixed className="h-4 w-4" />
                      )}
                      {detectingLocation
                        ? "Detecting location..."
                        : lat !== null && lng !== null
                          ? "Update Real Location"
                          : "Locate Me"}
                    </Button>
                    {lat !== null && lng !== null && (
                      <p className="rounded-md bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-700">
                        GPS Latitude/Longitude: {lat.toFixed(4)},{" "}
                        {lng.toFixed(4)}
                      </p>
                    )}
                  </div>
                )}
              </>
            )}

            {formMessage && (
              <output
                className={`rounded-md border px-3 py-2 text-xs font-medium ${
                  formMessage.type === "error"
                    ? "border-destructive/30 bg-destructive/10 text-destructive"
                    : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700"
                }`}
                aria-live="polite"
              >
                {formMessage.text}
              </output>
            )}

            <Button
              type="submit"
              className="w-full gap-2"
              disabled={isSubmitting}
              onClick={(e) => {
                e.preventDefault();
                void submitCredentials();
              }}
            >
              {isSubmitting
                ? isSignUp
                  ? "Registering..."
                  : "Logging in..."
                : isSignUp
                  ? t("register")
                  : t("login")}
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowRight className="h-4 w-4" />
              )}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
