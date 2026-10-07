import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { NavigationContainer, type LinkingOptions } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator, type NativeStackScreenProps } from "@react-navigation/native-stack";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Manrope_400Regular, Manrope_500Medium, Manrope_700Bold, Manrope_800ExtraBold, useFonts } from "@expo-google-fonts/manrope";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { AuthProvider, useAuth } from "@apnastay/mobile-auth";
import { ApiError, formatDate, formatMoney, resolveApiBaseUrl, sentenceCase, type EligibleStay, type TenantInvoice } from "@apnastay/mobile-api";
import { AppButton, Body, Card, colors, Divider, EmptyState, ErrorState, Eyebrow, Field, Label, LoadingState, Metric, Pill, Screen, SectionTitle, Title, UnavailableState, type } from "@apnastay/mobile-ui";

type RootStackParams = { Main: undefined; Room: undefined; Booking: undefined; Documents: undefined; Identity: undefined; GiveNotice: undefined; Settings: undefined };
type TabParams = { Home: undefined; Payments: undefined; Requests: undefined; Notices: undefined; Profile: undefined };
const Root = createNativeStackNavigator<RootStackParams>();
const Tabs = createBottomTabNavigator<TabParams>();

const baseUrl = resolveApiBaseUrl({ configured: process.env.EXPO_PUBLIC_API_URL, development: __DEV__, platform: Platform.OS === "android" ? "android" : Platform.OS === "ios" ? "ios" : "web" });
const linking: LinkingOptions<RootStackParams> = {
  prefixes: ["apnastay-tenant://"],
  config: { screens: { Main: "home", Documents: "documents", GiveNotice: "notice-to-leave", Booking: "booking", Room: "room", Identity: "identity", Settings: "settings" } },
};

function useRemote<T>(loader: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setError(null);
    try { setData(await loader()); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to load data."); }
    finally { setLoading(false); }
  }, [loader]);
  useEffect(() => { void load(); }, [load]);
  return { data, error, loading, refresh: load };
}

function LoginScreen() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    setBusy(true); setError(null);
    try { await signIn(email, password); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Sign in failed."); }
    finally { setBusy(false); }
  };
  return <Screen>
    <View style={styles.loginBrand}><Eyebrow>APNASTAY TENANT</Eyebrow><Title subtitle="Your stay, payments and requests in one secure place.">Welcome back</Title></View>
    <Card><Label>Email or username</Label><Field autoCapitalize="none" autoCorrect={false} value={email} onChangeText={setEmail} /><Label>Password</Label><Field secureTextEntry value={password} onChangeText={setPassword} onSubmitEditing={submit} />{error ? <Text style={styles.error}>{error}</Text> : null}<AppButton label={busy ? "Signing in…" : "Sign in"} disabled={busy || !email || !password} onPress={submit} />{__DEV__ ? <Body muted>Development aliases are accepted by the local server.</Body> : null}</Card>
  </Screen>;
}

function HomeScreen({ navigation }: { navigation: any }) {
  const { client } = useAuth();
  const loader = useCallback(async () => { const [invoices, stays] = await Promise.all([client.tenantInvoices(), client.tenantStays()]); return { invoices, stays }; }, [client]);
  const state = useRemote(loader);
  if (state.loading) return <LoadingState label="Loading your stay…" />;
  if (state.error) return <Screen><ErrorState message={state.error} onRetry={state.refresh} /></Screen>;
  const invoices = state.data?.invoices ?? [];
  const open = invoices.filter((item) => Number(item.outstanding) > 0);
  const next = [...open].sort((a, b) => a.due_date.localeCompare(b.due_date))[0];
  const currentStay = (state.data?.stays ?? [])[0];
  const property = next?.property_name || invoices[0]?.property_name || currentStay?.property_name || "No active property";
  return <Screen refreshing={false} onRefresh={state.refresh}>
    <Eyebrow>MY STAY</Eyebrow><Title subtitle={property}>Hello, here’s what needs your attention.</Title>
    <View style={styles.metricRow}><Metric label="Next outstanding" value={next ? formatMoney(next.outstanding) : formatMoney("0.00")} note={open.length ? `${open.length} open item${open.length === 1 ? "" : "s"}; see Payments for each exact balance` : "Nothing due"} /><Metric label="Next due" value={next ? formatDate(next.due_date) : "Clear"} note={next?.invoice_number} /></View>
    <SectionTitle>Quick actions</SectionTitle><View style={styles.actionGrid}>
      <Action title="Pay rent" note="Authoritative invoice balance" onPress={() => navigation.navigate("Payments")} />
      <Action title="Raise request" note="Maintenance, complaint or other" onPress={() => navigation.navigate("Requests")} />
      <Action title="View room" note="Stay and assignment details" onPress={() => navigation.getParent()?.navigate("Room")} />
      <Action title="Give notice" note="Leaving notice workflow" onPress={() => navigation.getParent()?.navigate("GiveNotice")} />
    </View>
    <SectionTitle>Stay history</SectionTitle>{currentStay ? <Card><Label>{currentStay.property_name}</Label><Body>{formatDate(currentStay.stay_start)} – {formatDate(currentStay.stay_end)}</Body><Pill tone="success">Completed verified stay</Pill></Card> : <EmptyState title="No completed stay record" message="Your server-authorized stay history will appear here when available." />}
    <SectionTitle>Important notice</SectionTitle><UnavailableState domain="Notices" />
  </Screen>;
}

function Action({ title, note, onPress }: { title: string; note: string; onPress: () => void }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.action, pressed && styles.pressed]}><Text style={styles.actionTitle}>{title}</Text><Text style={styles.actionNote}>{note}</Text></Pressable>;
}

function PaymentsScreen() {
  const { client } = useAuth();
  const loader = useCallback(() => client.tenantInvoices(), [client]);
  const state = useRemote(loader);
  const [busyId, setBusyId] = useState<string | null>(null);
  const pay = async (invoice: TenantInvoice) => {
    setBusyId(invoice.id);
    try {
      const order = await client.createTenantCheckout(invoice.id);
      if (!order.configured || !order.gateway_order_id || !order.provider_order_id || !order.key_id || !order.amount_subunits || !order.currency) { Alert.alert("Online payment unavailable", order.message); return; }
      const { default: RazorpayCheckout } = await import("react-native-razorpay");
      const checkout = await RazorpayCheckout.open({ key: order.key_id, amount: order.amount_subunits, currency: order.currency, name: "APNASTAY", description: order.purpose || `Invoice ${invoice.invoice_number}`, order_id: order.provider_order_id, theme: { color: colors.orange } });
      const verified = await client.verifyCheckout({ gateway_order_id: order.gateway_order_id, razorpay_order_id: checkout.razorpay_order_id, razorpay_payment_id: checkout.razorpay_payment_id, razorpay_signature: checkout.razorpay_signature });
      if (verified.status === "CONFIRMED") Alert.alert("Payment confirmed", verified.receipt_number ? `Receipt ${verified.receipt_number} is ready.` : verified.message);
      else Alert.alert("Verification pending", verified.message);
      await state.refresh();
    } catch (reason) {
      const message = reason instanceof ApiError ? reason.message : reason instanceof Error ? reason.message : "Checkout was not completed.";
      Alert.alert("Payment not confirmed", message);
    } finally { setBusyId(null); }
  };
  const sharePdf = async (invoice: TenantInvoice, receipt: boolean) => {
    setBusyId(invoice.id);
    const suffix = receipt ? "receipt" : "invoice";
    const destination = `${FileSystem.cacheDirectory}APNASTAY-${suffix}-${invoice.invoice_number.replace(/[^a-z0-9-]/gi, "-")}.pdf`;
    try {
      await client.download(receipt ? `/reports/documents/invoices/${encodeURIComponent(invoice.id)}/receipt.pdf` : `/reports/documents/invoices/${encodeURIComponent(invoice.id)}.pdf`, destination, FileSystem.downloadAsync);
      if (!(await Sharing.isAvailableAsync())) throw new Error("File sharing is not available on this device.");
      await Sharing.shareAsync(destination, { mimeType: "application/pdf", dialogTitle: receipt ? "Save or share receipt" : "Save or share invoice" });
    } catch (reason) { Alert.alert("Document unavailable", reason instanceof Error ? reason.message : "Could not prepare this document."); }
    finally { await FileSystem.deleteAsync(destination, { idempotent: true }).catch(() => undefined); setBusyId(null); }
  };
  if (state.loading) return <LoadingState label="Loading payments…" />;
  return <Screen refreshing={false} onRefresh={state.refresh}><Eyebrow>PAYMENTS</Eyebrow><Title subtitle="Balances and documents come directly from the APNASTAY ledger.">Invoices & receipts</Title>{state.error ? <ErrorState message={state.error} onRetry={state.refresh} /> : null}{!state.error && !state.data?.length ? <EmptyState title="No invoices" message="There are no authorized billing records for this account." /> : state.data?.map((invoice) => <Card key={invoice.id}>
    <View style={styles.between}><Label>{invoice.invoice_number}</Label><Pill tone={Number(invoice.outstanding) > 0 ? "warning" : "success"}>{sentenceCase(invoice.status)}</Pill></View><Body muted>{invoice.property_name} · {invoice.purpose}</Body><Divider /><View style={styles.between}><Body>Outstanding</Body><Text style={styles.amount}>{formatMoney(invoice.outstanding)}</Text></View><Body muted>Issued {formatDate(invoice.issued_date)} · Due {formatDate(invoice.due_date)}</Body>
    {Number(invoice.outstanding) > 0 ? <AppButton label={busyId === invoice.id ? "Please wait…" : "Pay securely"} disabled={busyId !== null} onPress={() => pay(invoice)} /> : null}
    <AppButton label="Invoice PDF" variant="secondary" disabled={busyId !== null} onPress={() => sharePdf(invoice, false)} />
    {invoice.receipt_number ? <AppButton label={`Receipt PDF · ${invoice.receipt_number}`} variant="secondary" disabled={busyId !== null} onPress={() => sharePdf(invoice, true)} /> : null}
  </Card>)}</Screen>;
}

function RequestsScreen({ navigation }: { navigation: any }) {
  return <Screen><Eyebrow>REQUESTS</Eyebrow><Title subtitle="Choose the type so it reaches the right workflow.">How can we help?</Title><Action title="Maintenance" note="Report an issue with your room or property" onPress={() => navigation.getParent()?.navigate("Documents")} /><Action title="Complaint" note="Raise and track a tenant complaint" onPress={() => navigation.getParent()?.navigate("Documents")} /><Action title="Other request" note="Ask the property team for help" onPress={() => navigation.getParent()?.navigate("Documents")} /><UnavailableState domain="Requests" /></Screen>;
}
function NoticesScreen() { return <Screen><Eyebrow>NOTICES</Eyebrow><Title subtitle="Only notices included in your server-side recipient snapshot appear here.">Property updates</Title><UnavailableState domain="Notices" /></Screen>; }
function ProfileScreen({ navigation }: { navigation: any }) {
  const { user, signOut } = useAuth();
  return <Screen><Eyebrow>PROFILE</Eyebrow><Title subtitle="Account and verification settings.">{user?.name || "Tenant"}</Title><Card><Label>{user?.email}</Label><Pill tone="success">Active tenant account</Pill></Card><SectionTitle>Your account</SectionTitle><Action title="Identity verification" note="Status only; full Aadhaar or PAN is never displayed" onPress={() => navigation.getParent()?.navigate("Identity")} /><Action title="Documents" note="Secure server-authorized documents" onPress={() => navigation.getParent()?.navigate("Documents")} /><Action title="Settings" note="Session and app configuration" onPress={() => navigation.getParent()?.navigate("Settings")} /><AppButton label="Log out" variant="danger" onPress={() => void signOut()} /></Screen>;
}
function SecondaryScreen({ route }: NativeStackScreenProps<RootStackParams, Exclude<keyof RootStackParams, "Main">>) {
  const copy: Record<string, [string, string]> = { Room: ["My room", "The current backend does not expose a tenant room/bed assignment projection."], Booking: ["Booking", "Booking activation is handled by the existing secure invitation flow."], Documents: ["Secure documents", "The secure document listing and upload API is not available to the mobile client yet."], Identity: ["Identity verification", "Verification status is not exposed by the current mobile-authorized API. Full identity numbers are never cached or shown."], GiveNotice: ["Give notice", "The LeavingNotice domain is not present in the current backend, so no local substitute was created."], Settings: ["Settings", "Authentication is stored in OS-protected storage. Logout clears the local token and in-memory data."] };
  const [title, message] = copy[route.name] ?? ["APNASTAY", "This destination is not available."];
  return <Screen><Eyebrow>APNASTAY TENANT</Eyebrow><Title>{title}</Title><EmptyState title="Not connected" message={message} /></Screen>;
}

function MainTabs() { return <Tabs.Navigator screenOptions={{ headerShown: false, tabBarActiveTintColor: colors.orange, tabBarInactiveTintColor: colors.muted, tabBarLabelStyle: styles.tabLabel, tabBarStyle: styles.tabBar }}><Tabs.Screen name="Home" component={HomeScreen} /><Tabs.Screen name="Payments" component={PaymentsScreen} /><Tabs.Screen name="Requests" component={RequestsScreen} /><Tabs.Screen name="Notices" component={NoticesScreen} /><Tabs.Screen name="Profile" component={ProfileScreen} /></Tabs.Navigator>; }
function SignedInApp() { return <NavigationContainer linking={linking}><Root.Navigator screenOptions={{ headerTintColor: colors.navy, headerTitleStyle: { fontFamily: type.bold } }}><Root.Screen name="Main" component={MainTabs} options={{ headerShown: false }} /><Root.Screen name="Room" component={SecondaryScreen} /><Root.Screen name="Booking" component={SecondaryScreen} /><Root.Screen name="Documents" component={SecondaryScreen} /><Root.Screen name="Identity" component={SecondaryScreen} /><Root.Screen name="GiveNotice" component={SecondaryScreen} options={{ title: "Give notice" }} /><Root.Screen name="Settings" component={SecondaryScreen} /></Root.Navigator></NavigationContainer>; }
function Gate() { const { user, loading } = useAuth(); if (loading) return <LoadingState label="Restoring secure session…" />; return user ? <SignedInApp /> : <LoginScreen />; }

export default function App() {
  const [fontsLoaded, fontError] = useFonts({ Manrope_400Regular, Manrope_500Medium, Manrope_700Bold, Manrope_800ExtraBold });
  if (!fontsLoaded && !fontError) return null;
  return <SafeAreaProvider><StatusBar style="dark" /><AuthProvider baseUrl={baseUrl} expectedRole="tenant" storageKey="apnastay.tenant.session"><Gate /></AuthProvider></SafeAreaProvider>;
}

const styles = StyleSheet.create({ loginBrand: { marginTop: 60 }, metricRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 }, actionGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 }, action: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 14, minHeight: 82, minWidth: "46%", flex: 1, padding: 14, justifyContent: "center", gap: 4 }, actionTitle: { color: colors.navy, fontFamily: type.bold, fontSize: 14 }, actionNote: { color: colors.muted, fontFamily: type.regular, fontSize: 11, lineHeight: 16 }, pressed: { opacity: .75 }, between: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", gap: 8 }, amount: { color: colors.ink, fontFamily: type.extraBold, fontSize: 20 }, error: { color: colors.danger, fontFamily: type.medium, fontSize: 13 }, tabLabel: { fontFamily: type.bold, fontSize: 10 }, tabBar: { borderTopColor: colors.border, minHeight: 62, paddingTop: 7, paddingBottom: 8 } });
