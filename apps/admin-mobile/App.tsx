import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { NavigationContainer, type LinkingOptions } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator, type NativeStackScreenProps } from "@react-navigation/native-stack";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Manrope_400Regular, Manrope_500Medium, Manrope_700Bold, Manrope_800ExtraBold, useFonts } from "@expo-google-fonts/manrope";
import { AuthProvider, useAuth } from "@apnastay/mobile-auth";
import { formatDate, formatMoney, resolveApiBaseUrl, sentenceCase, type BookingApplication, type ReportPreview, type ReportValue } from "@apnastay/mobile-api";
import { AppButton, Body, Card, colors, Divider, EmptyState, ErrorState, Eyebrow, Field, Label, LoadingState, Metric, Pill, Screen, SectionTitle, Title, UnavailableState, type } from "@apnastay/mobile-ui";

type ReportRow = Record<string, ReportValue>;
type RootStackParams = { Main: undefined; BedDetail: { row: ReportRow }; BookingDetail: { id: string }; Payments: undefined; Maintenance: undefined; Complaints: undefined; Requests: undefined; Notices: undefined; Staff: undefined; Documents: undefined; Settings: undefined };
type TabParams = { Home: undefined; Occupancy: undefined; Tenants: undefined; Tasks: undefined; More: undefined };
const Root = createNativeStackNavigator<RootStackParams>();
const Tabs = createBottomTabNavigator<TabParams>();
const baseUrl = resolveApiBaseUrl({ configured: process.env.EXPO_PUBLIC_API_URL, development: __DEV__, platform: Platform.OS === "android" ? "android" : Platform.OS === "ios" ? "ios" : "web" });
const linking: LinkingOptions<RootStackParams> = { prefixes: ["apnastay-admin://"], config: { screens: { Main: "home", BookingDetail: "booking/:id", Payments: "payments", Maintenance: "maintenance", Complaints: "complaints", Requests: "requests", Notices: "notices" } } };

function useRemote<T>(loader: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => { setError(null); try { setData(await loader()); } catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to load data."); } finally { setLoading(false); } }, [loader]);
  useEffect(() => { void load(); }, [load]);
  return { data, error, loading, refresh: load };
}

function LoginScreen() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async () => { setBusy(true); setError(null); try { await signIn(email, password); } catch (reason) { setError(reason instanceof Error ? reason.message : "Sign in failed."); } finally { setBusy(false); } };
  return <Screen><View style={styles.loginBrand}><Eyebrow>APNASTAY PROPERTY ADMIN</Eyebrow><Title subtitle="See what needs attention at your property.">Operations, in hand</Title></View><Card><Label>Email or username</Label><Field autoCapitalize="none" autoCorrect={false} value={email} onChangeText={setEmail} /><Label>Password</Label><Field secureTextEntry value={password} onChangeText={setPassword} onSubmitEditing={submit} />{error ? <Text style={styles.error}>{error}</Text> : null}<AppButton label={busy ? "Signing in…" : "Sign in"} disabled={busy || !email || !password} onPress={submit} />{__DEV__ ? <Body muted>Development aliases are accepted by the local server.</Body> : null}</Card></Screen>;
}

function value(report: ReportPreview | null, key: string) { const found = report?.summary[key]; return found === undefined ? 0 : Number(found); }
function rows(report: ReportPreview | null) { return report?.sections.flatMap((section) => section.rows) ?? []; }
function tone(status: string): "success" | "warning" | "danger" | "info" | "neutral" { const normalized = status.toUpperCase(); if (["AVAILABLE", "ACTIVE", "CONFIRMED", "PAID", "RESOLVED"].includes(normalized)) return "success"; if (["REJECTED", "CANCELLED", "OVERDUE", "UNAVAILABLE"].includes(normalized)) return "danger"; if (["HELD", "RESERVED", "PENDING", "UNDER_REVIEW"].includes(normalized)) return "warning"; return "info"; }

function HomeScreen({ navigation }: { navigation: any }) {
  const { client } = useAuth();
  const loader = useCallback(async () => { const [occupancy, rent, bookings] = await Promise.all([client.report("occupancy"), client.report("rent-collection"), client.bookings()]); return { occupancy, rent, bookings }; }, [client]);
  const state = useRemote(loader);
  if (state.loading) return <LoadingState label="Loading property attention…" />;
  if (state.error) return <Screen><ErrorState message={state.error} onRetry={state.refresh} /></Screen>;
  const data = state.data!;
  const today = new Date().toISOString().slice(0, 10);
  const checkIns = data.bookings.filter((item) => item.intended_check_in === today && !["REJECTED", "CANCELLED", "EXPIRED"].includes(item.status)).length;
  const available = value(data.occupancy, "Available");
  const total = value(data.occupancy, "Total beds");
  const occupied = value(data.occupancy, "Occupied / reserved");
  return <Screen refreshing={false} onRefresh={state.refresh}><Eyebrow>TODAY · {data.occupancy.context}</Eyebrow><Title subtitle="Live server-authorized operational signals.">What needs attention</Title>
    <View style={styles.metricRow}><Metric label="Occupied / reserved" value={`${occupied} / ${total}`} note="Authoritative bed states" /><Metric label="Vacant beds" value={String(available)} note="Available now" /></View>
    <View style={styles.metricRow}><Metric label="Today’s check-ins" value={String(checkIns)} note="Booking intentions" /><Metric label="Outstanding" value={formatMoney(data.rent.summary.Outstanding ?? 0)} note="Current report period" /></View>
    <SectionTitle>Action queue</SectionTitle><Action title="Booking queue" note={`${data.bookings.filter((item) => ["SUBMITTED", "UNDER_REVIEW"].includes(item.status)).length} awaiting decision`} onPress={() => navigation.navigate("Tasks")} /><Action title="Urgent maintenance" note="Workflow API not connected" onPress={() => navigation.getParent()?.navigate("Maintenance")} /><Action title="Complaints & requests" note="Workflow APIs not connected" onPress={() => navigation.getParent()?.navigate("Complaints")} />
    <SectionTitle>Upcoming check-outs</SectionTitle><EmptyState title="Not available" message="The authoritative checkout workflow is not exposed by the current backend API." />
  </Screen>;
}

function Action({ title, note, onPress }: { title: string; note: string; onPress: () => void }) { return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.action, pressed && styles.pressed]}><View style={{ flex: 1 }}><Text style={styles.actionTitle}>{title}</Text><Text style={styles.actionNote}>{note}</Text></View><Text style={styles.chevron}>›</Text></Pressable>; }

function OccupancyScreen({ navigation }: { navigation: any }) {
  const { client } = useAuth(); const loader = useCallback(() => client.report("occupancy"), [client]); const state = useRemote(loader);
  if (state.loading) return <LoadingState label="Loading bed inventory…" />;
  const inventory = rows(state.data);
  const grouped = inventory.reduce<Record<string, ReportRow[]>>((result, row) => { const room = String(row.room || "Unassigned room"); (result[room] ||= []).push(row); return result; }, {});
  return <Screen refreshing={false} onRefresh={state.refresh}><Eyebrow>OCCUPANCY</Eyebrow><Title subtitle="Property → room → bed. Status is always shown in text.">{state.data?.context || "Assigned property"}</Title>{state.error ? <ErrorState message={state.error} onRetry={state.refresh} /> : Object.keys(grouped).length === 0 ? <EmptyState title="No bed inventory" message="No authorized inventory is available." /> : Object.entries(grouped).map(([room, beds]) => <View key={room} style={styles.group}><SectionTitle>{room}</SectionTitle><Body muted>{String(beds[0]?.building || state.data?.context)} · Floor {String(beds[0]?.floor || "—")}</Body><View style={styles.bedGrid}>{beds.map((bed, index) => <Pressable key={`${String(bed.bed)}-${index}`} accessibilityRole="button" accessibilityLabel={`${String(bed.bed)}, ${sentenceCase(String(bed.state))}`} onPress={() => navigation.getParent()?.navigate("BedDetail", { row: bed })} style={({ pressed }) => [styles.bed, pressed && styles.pressed]}><Text style={styles.bedName}>{String(bed.bed)}</Text><Pill tone={tone(String(bed.state))}>{sentenceCase(String(bed.state))}</Pill></Pressable>)}</View></View>)}</Screen>;
}

function TenantsScreen() {
  const { client } = useAuth(); const loader = useCallback(() => client.report("tenant-stays"), [client]); const state = useRemote(loader); const [query, setQuery] = useState("");
  if (state.loading) return <LoadingState label="Loading tenants…" />;
  const tenants = rows(state.data).filter((row) => `${row.tenant} ${row.room_bed} ${row.status}`.toLowerCase().includes(query.trim().toLowerCase()));
  return <Screen refreshing={false} onRefresh={state.refresh}><Eyebrow>TENANT LOOKUP</Eyebrow><Title subtitle="Minimal stay data for the one property assigned to you.">Find a tenant</Title><Field accessibilityLabel="Search tenants" placeholder="Search name, room or status" value={query} onChangeText={setQuery} />{state.error ? <ErrorState message={state.error} onRetry={state.refresh} /> : tenants.length === 0 ? <EmptyState title="No matching tenants" message="Try a different name, room or stay status." /> : tenants.map((row, index) => <Card key={`${String(row.tenant)}-${index}`}><View style={styles.between}><Label>{String(row.tenant)}</Label><Pill tone={tone(String(row.status))}>{sentenceCase(String(row.status))}</Pill></View><Body>{String(row.room_bed)}</Body><Body muted>Check-in {formatDate(String(row.check_in))} · Expected checkout {formatDate(row.expected_checkout ? String(row.expected_checkout) : null)}</Body><Divider /><Body muted>Check-in and checkout actions will appear when the authoritative workflow API is available.</Body></Card>)}</Screen>;
}

function TasksScreen({ navigation }: { navigation: any }) {
  const { client } = useAuth(); const loader = useCallback(() => client.bookings(), [client]); const state = useRemote(loader);
  if (state.loading) return <LoadingState label="Loading booking queue…" />;
  return <Screen refreshing={false} onRefresh={state.refresh}><Eyebrow>TASKS</Eyebrow><Title subtitle="Bookings are revalidated by the server when you act.">Booking queue</Title>{state.error ? <ErrorState message={state.error} onRetry={state.refresh} /> : !state.data?.length ? <EmptyState title="Queue is clear" message="No booking applications are in your authorized property scope." /> : state.data.map((booking) => <Pressable key={booking.id} accessibilityRole="button" onPress={() => navigation.getParent()?.navigate("BookingDetail", { id: booking.id })}><Card><View style={styles.between}><Label>{booking.reference}</Label><Pill tone={tone(booking.status)}>{sentenceCase(booking.status)}</Pill></View><Body>{booking.full_name} · {booking.offering_name}</Body><Body muted>Requested {formatDate(booking.intended_check_in)}</Body></Card></Pressable>)}<SectionTitle>Other operational tasks</SectionTitle><Action title="Maintenance" note="Assign, schedule and resolve" onPress={() => navigation.getParent()?.navigate("Maintenance")} /><Action title="Complaints" note="Review and respond" onPress={() => navigation.getParent()?.navigate("Complaints")} /><Action title="Other requests" note="Approve or reject" onPress={() => navigation.getParent()?.navigate("Requests")} /></Screen>;
}

function MoreScreen({ navigation }: { navigation: any }) {
  const { user, signOut } = useAuth();
  return <Screen><Eyebrow>MORE</Eyebrow><Title subtitle={user?.email}>{user?.name || "Property Admin"}</Title><Action title="Payments" note="Tenant balances and payment ledger" onPress={() => navigation.getParent()?.navigate("Payments")} /><Action title="Notices" note="Draft, audience, publish and archive" onPress={() => navigation.getParent()?.navigate("Notices")} /><Action title="Staff" note="Property staff operations" onPress={() => navigation.getParent()?.navigate("Staff")} /><Action title="Documents" note="Secure document access" onPress={() => navigation.getParent()?.navigate("Documents")} /><Action title="Settings" note="Session and environment" onPress={() => navigation.getParent()?.navigate("Settings")} /><AppButton label="Log out" variant="danger" onPress={() => void signOut()} /></Screen>;
}

function BedDetailScreen({ route }: NativeStackScreenProps<RootStackParams, "BedDetail">) { const row = route.params.row; return <Screen><Eyebrow>{String(row.property)}</Eyebrow><Title subtitle={`${String(row.room)} · ${String(row.bed)}`}>Bed details</Title><Card><View style={styles.between}><Label>Inventory state</Label><Pill tone={tone(String(row.state))}>{sentenceCase(String(row.state))}</Pill></View><Divider /><Label>Current tenant</Label><Body>{String(row.current_tenant || "Not assigned")}</Body></Card><EmptyState title="Contextual actions" message="Bed assignment and check-in/out stay on the server. The existing booking acceptance workflow can reserve eligible inventory safely." /></Screen>; }

function BookingDetailScreen({ route }: NativeStackScreenProps<RootStackParams, "BookingDetail">) {
  const { client } = useAuth(); const loader = useCallback(async () => { const all = await client.bookings(); const found = all.find((item) => item.id === route.params.id); if (!found) throw new Error("Booking not found in your authorized property scope."); return found; }, [client, route.params.id]); const state = useRemote(loader); const [busy, setBusy] = useState(false);
  const act = (action: "UNDER_REVIEW" | "ACCEPT" | "REJECT" | "CANCEL") => Alert.alert(action === "ACCEPT" ? "Accept and hold inventory?" : `${sentenceCase(action)} booking?`, "The server will revalidate booking state and property inventory before applying this action.", [{ text: "Back", style: "cancel" }, { text: sentenceCase(action), style: action === "REJECT" || action === "CANCEL" ? "destructive" : "default", onPress: async () => { setBusy(true); try { await client.updateBooking(route.params.id, action); await state.refresh(); } catch (reason) { Alert.alert("Action not completed", reason instanceof Error ? reason.message : "The server rejected this action."); } finally { setBusy(false); } } }]);
  if (state.loading) return <LoadingState label="Revalidating booking…" />;
  if (state.error || !state.data) return <Screen><ErrorState message={state.error || "Booking unavailable."} onRetry={state.refresh} /></Screen>;
  const booking: BookingApplication = state.data;
  return <Screen refreshing={false} onRefresh={state.refresh}><Eyebrow>{booking.reference}</Eyebrow><Title subtitle={booking.property_name}>{booking.full_name}</Title><Card><View style={styles.between}><Label>{booking.offering_name}</Label><Pill tone={tone(booking.status)}>{sentenceCase(booking.status)}</Pill></View><Body>Check-in {formatDate(booking.intended_check_in)}</Body><Body muted>Expected checkout {formatDate(booking.expected_checkout)}</Body><Divider /><Body>{booking.email}</Body><Body>{booking.mobile}</Body></Card><SectionTitle>Authorized actions</SectionTitle>{booking.status === "SUBMITTED" ? <AppButton label="Mark under review" disabled={busy} onPress={() => act("UNDER_REVIEW")} /> : null}{["SUBMITTED", "UNDER_REVIEW"].includes(booking.status) ? <><AppButton label="Accept and assign eligible bed" disabled={busy} onPress={() => act("ACCEPT")} /><AppButton label="Reject booking" variant="danger" disabled={busy} onPress={() => act("REJECT")} /></> : null}{["ACCEPTED", "INVITATION_SENT", "AWAITING_ACTIVATION", "AWAITING_PAYMENT"].includes(booking.status) ? <AppButton label="Cancel and release hold" variant="danger" disabled={busy} onPress={() => act("CANCEL")} /> : null}<SectionTitle>Timeline</SectionTitle>{booking.history.map((item, index) => <Card key={`${item.at}-${index}`}><View style={styles.between}><Label>{sentenceCase(item.status)}</Label><Body muted>{formatDate(item.at)}</Body></View>{item.note ? <Body>{item.note}</Body> : null}</Card>)}</Screen>;
}

function PaymentsScreen() { const { client } = useAuth(); const loader = useCallback(() => client.report("rent-collection"), [client]); const state = useRemote(loader); if (state.loading) return <LoadingState label="Loading balances…" />; return <Screen refreshing={false} onRefresh={state.refresh}><Eyebrow>PAYMENTS</Eyebrow><Title subtitle="Read-only authoritative rent collection view.">Tenant balances</Title>{state.error ? <ErrorState message={state.error} onRetry={state.refresh} /> : <><View style={styles.metricRow}><Metric label="Billed" value={formatMoney(state.data?.summary.Billed ?? 0)} /><Metric label="Outstanding" value={formatMoney(state.data?.summary.Outstanding ?? 0)} /></View>{rows(state.data).map((row, index) => <Card key={`${String(row.tenant_account)}-${index}`}><View style={styles.between}><Label>{String(row.tenant_account)}</Label><Pill tone={tone(String(row.status))}>{sentenceCase(String(row.status))}</Pill></View><Body muted>{String(row.billing_period)}</Body><Body>Outstanding {formatMoney(row.outstanding === null ? 0 : String(row.outstanding))}</Body><Body muted>{sentenceCase(String(row.payer_type))} payer · due {formatDate(String(row.due_date))}</Body></Card>)}<UnavailableState domain="Manual payment recording" /></>}</Screen>; }
function UnsupportedScreen({ route }: NativeStackScreenProps<RootStackParams, "Maintenance" | "Complaints" | "Requests" | "Notices" | "Staff" | "Documents" | "Settings">) { const descriptions: Record<string, string> = { Maintenance: "The maintenance workflow, assignments, comments and secure attachments are not exposed by the current backend.", Complaints: "The complaints workflow and internal-note separation are not exposed by the current backend.", Requests: "The other-request approval workflow is not exposed by the current backend.", Notices: "Notice drafting, recipient snapshots and publishing are not exposed by the current backend.", Staff: "Property staff assignment is not exposed by the current backend.", Documents: "The secure document listing and upload pipeline is not exposed by the current backend.", Settings: "Authentication is stored in OS-protected storage. There is no property switcher; server assignment controls scope." }; return <Screen><Eyebrow>PROPERTY OPERATIONS</Eyebrow><Title>{route.name}</Title><EmptyState title="Not connected" message={descriptions[route.name] ?? "This workflow is not connected."} /></Screen>; }

function MainTabs() { return <Tabs.Navigator screenOptions={{ headerShown: false, tabBarActiveTintColor: colors.orange, tabBarInactiveTintColor: colors.muted, tabBarLabelStyle: styles.tabLabel, tabBarStyle: styles.tabBar }}><Tabs.Screen name="Home" component={HomeScreen} /><Tabs.Screen name="Occupancy" component={OccupancyScreen} /><Tabs.Screen name="Tenants" component={TenantsScreen} /><Tabs.Screen name="Tasks" component={TasksScreen} /><Tabs.Screen name="More" component={MoreScreen} /></Tabs.Navigator>; }
function SignedInApp() { return <NavigationContainer linking={linking}><Root.Navigator screenOptions={{ headerTintColor: colors.navy, headerTitleStyle: { fontFamily: type.bold } }}><Root.Screen name="Main" component={MainTabs} options={{ headerShown: false }} /><Root.Screen name="BedDetail" component={BedDetailScreen} options={{ title: "Bed details" }} /><Root.Screen name="BookingDetail" component={BookingDetailScreen} options={{ title: "Booking" }} /><Root.Screen name="Payments" component={PaymentsScreen} />{(["Maintenance", "Complaints", "Requests", "Notices", "Staff", "Documents", "Settings"] as const).map((name) => <Root.Screen key={name} name={name} component={UnsupportedScreen} />)}</Root.Navigator></NavigationContainer>; }
function Gate() { const { user, loading } = useAuth(); if (loading) return <LoadingState label="Restoring secure session…" />; return user ? <SignedInApp /> : <LoginScreen />; }
export default function App() { const [fontsLoaded, fontError] = useFonts({ Manrope_400Regular, Manrope_500Medium, Manrope_700Bold, Manrope_800ExtraBold }); if (!fontsLoaded && !fontError) return null; return <SafeAreaProvider><StatusBar style="dark" /><AuthProvider baseUrl={baseUrl} expectedRole="property_admin" storageKey="apnastay.admin.session"><Gate /></AuthProvider></SafeAreaProvider>; }

const styles = StyleSheet.create({ loginBrand: { marginTop: 60 }, metricRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 }, group: { gap: 8 }, bedGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 }, bed: { minWidth: 140, flexGrow: 1, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 14, padding: 14, gap: 8 }, bedName: { color: colors.ink, fontFamily: type.extraBold, fontSize: 16 }, action: { flexDirection: "row", alignItems: "center", backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 14, minHeight: 72, padding: 14, gap: 10 }, actionTitle: { color: colors.navy, fontFamily: type.bold, fontSize: 14 }, actionNote: { color: colors.muted, fontFamily: type.regular, fontSize: 11, lineHeight: 16 }, chevron: { color: colors.orange, fontFamily: type.extraBold, fontSize: 28 }, pressed: { opacity: .75 }, between: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", gap: 8 }, error: { color: colors.danger, fontFamily: type.medium, fontSize: 13 }, tabLabel: { fontFamily: type.bold, fontSize: 10 }, tabBar: { borderTopColor: colors.border, minHeight: 62, paddingTop: 7, paddingBottom: 8 } });
