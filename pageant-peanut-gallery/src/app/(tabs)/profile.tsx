import { formatEventDateTime } from '@/utils/event-date-time';
import { Link, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/utils/auth-context';
import type { PageantEvent } from '@/constants/events';
import { loadOrganizedEvents } from '@/utils/user-events';
import { loadMyBallots, type ArchivedBallot } from '@/utils/event-persistence';
import { loadUserProfile, saveUserProfile, type UserProfile } from '@/utils/user-profile';
import { saveJudgeName } from '@/utils/judge-name';
import PageNavigation from '@/components/page-navigation';
import AnnouncementBanner from '@/components/announcement-banner';
import { sendPasswordReset } from '@/components/password-reset-request';
import { authErrorMessage } from '@/utils/auth-redirect';

const ink = '#151515', gold = '#C6A24A', muted = '#776E5B', paper = '#FAF9F6';

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const hasAccount = !!user && !user.is_anonymous;
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [draft, setDraft] = useState<UserProfile | null>(null);
  const [judgeName, setJudgeName] = useState('');
  const [draftName, setDraftName] = useState('');
  const [editing, setEditing] = useState(false);
  const [ballots, setBallots] = useState<ArchivedBallot[]>([]);
  const [roleEvents, setRoleEvents] = useState<{ organized: PageantEvent[]; judged: PageantEvent[] }>({ organized: [], judged: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetMessage, setResetMessage] = useState('');

  const refresh = useCallback(async () => {
    if (!user) return;
    try {
      const [savedProfile, savedBallots, organizedEvents] = await Promise.all([
        loadUserProfile(user.id), loadMyBallots(user.id),
        user.is_anonymous ? Promise.resolve([]) : loadOrganizedEvents(user.id),
      ]);
      const savedName = user.is_anonymous ? 'Anonymous judge' : savedProfile.username;
      if (!user.is_anonymous) saveJudgeName(savedName);
      setProfile(savedProfile); setDraft(savedProfile); setJudgeName(savedName); setDraftName(savedName); setBallots(savedBallots); setRoleEvents({
        organized: organizedEvents,
        judged: savedBallots.filter(({ ballot }) => ballot.submittedTitle === 'Official Judge').map(({ event }) => event),
      }); setError('');
    } catch (value) {
      setError(value instanceof Error ? value.message : 'Could not load your profile.');
    } finally { setLoading(false); }
  }, [user]);

  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));

  const save = async () => {
    if (!draft || !user) return;
    if (!/^[a-zA-Z0-9_ ]{3,24}$/.test(draftName.trim())) { setError('Use 3–24 letters, numbers, spaces, or underscores for your username.'); return; }
    const next = { ...draft, username: draftName.trim() };
    setSaving(true); setError('');
    try { await saveUserProfile(next); saveJudgeName(next.username); setProfile(next); setDraft(next); setJudgeName(draftName.trim()); setDraftName(draftName.trim()); setEditing(false); }
    catch (value) { setError(authErrorMessage(value, 'Could not save your profile.')); }
    finally { setSaving(false); }
  };

  const requestReset = async () => {
    if (!user?.email) { setResetMessage('This account has no email address.'); return; }
    setResetting(true); setResetMessage('');
    try {
      await sendPasswordReset(user.email);
      setResetMessage('Password reset email sent. Open the link in your inbox to choose a new password.');
    } catch (value) { setResetMessage(authErrorMessage(value, 'Could not send the reset email.')); }
    finally { setResetting(false); }
  };

  if (loading) return <SafeAreaView style={s.safe} edges={['top']}><ActivityIndicator color={gold} style={{ marginTop: 60 }} /></SafeAreaView>;

  return <SafeAreaView style={s.safe} edges={['top']}><ScrollView contentContainerStyle={s.page}>
    <AnnouncementBanner />
    <PageNavigation underBanner />
    <View style={s.top}><View><Text style={s.kicker}>PAGEANT PEANUT GALLERY</Text><Text style={s.brand}>Your profile</Text></View>{hasAccount&&<Pressable onPress={() => { if (profile) { setDraft(profile); setDraftName(profile.username); setError(''); setResetMessage(''); setEditing(true); } }} style={s.editButton}><Text style={s.editText}>EDIT PROFILE</Text></Pressable>}</View>
    <View style={s.profileCard}><View style={s.avatar}><Text style={s.initial}>{(judgeName[0] || 'P').toUpperCase()}</Text></View><View style={s.profileInfo}><Text style={s.username}>{judgeName || 'Choose your ballot name'}</Text><Text style={s.profileCaption}>Unofficially judging pageants since today.</Text></View></View>
    {hasAccount ? <Pressable onPress={()=>void signOut().catch(()=>setError('Could not sign out. Please try again.'))} style={s.signOutButton}><Text style={s.signOutText}>SIGN OUT</Text></Pressable> : <><Text style={s.anonymousNote}>You can view events and submit anonymous ballots without an account. Create an account to manage events and access your profile across devices.</Text><View style={s.accountActions}><Link href="/sign-in" asChild><Pressable style={s.editButton}><Text style={s.editText}>SIGN IN</Text></Pressable></Link><Link href="/create-account" asChild><Pressable style={s.editButton}><Text style={s.editText}>CREATE ACCOUNT</Text></Pressable></Link></View></>}
    {Boolean(error) && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    {hasAccount && <>
      <ProfileEventList title="Events organized" events={roleEvents.organized} empty="Events you organize will appear here." />
      <ProfileEventList title="Events judged" events={roleEvents.judged} empty="Events where you submitted a ballot as an official judge will appear here." />
    </>}
    <View style={s.sectionHead}><View><Text style={s.sectionTitle}>Submitted ballots</Text></View><Text style={s.count}>{ballots.length}</Text></View>
    {ballots.length === 0 ? <View style={s.empty}><Text style={s.emptyTitle}>No ballots yet</Text><Text style={s.emptyText}>Your submitted event ballots will appear here.</Text></View> : ballots.map(({ event, ballot }) => <Link key={ballot.id} href={{ pathname: '/event/[id]', params: { id: event.id } }} asChild><Pressable style={s.ballotCard}><View style={s.ballotTop}><Text style={s.ballotDate}>{new Date(ballot.submittedAt).toLocaleDateString()}</Text><Text style={s.open}>OPEN EVENT →</Text></View><Text style={s.ballotEvent}>{event.name}</Text><Text style={s.byline}>Submitted by {ballot.submittedBy || profile?.username}{ballot.submittedTitle ? ` · ${ballot.submittedTitle}` : ''}</Text><View style={s.ballotStats}><Text style={s.stat}>{ballot.contestants.length} contestants</Text><Text style={s.statDot}>·</Text><Text style={s.stat}>{ballot.categories.filter((category) => category.kind === 'score').length} categories</Text><Text style={s.statDot}>·</Text><Text style={s.stat}>{ballot.categories.filter((category) => category.kind === 'award').length} awards</Text></View></Pressable></Link>)}
  </ScrollView>
  <Modal visible={editing} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setEditing(false)}><SafeAreaView style={s.modalSafe}><ScrollView contentContainerStyle={s.modalPage}><View style={s.sectionHead}><View><Text style={s.kicker}>PROFILE SETTINGS</Text><Text style={s.sectionTitle}>Edit profile</Text></View><Pressable onPress={() => setEditing(false)}><Text style={s.cancel}>CANCEL</Text></Pressable></View><Text style={s.fieldLabel}>USERNAME</Text><TextInput autoCapitalize="none" value={draftName} onChangeText={setDraftName} placeholder="Username" style={s.field}/>{Boolean(error) && <Text style={s.error}>{error}</Text>}<Pressable disabled={saving} onPress={save} style={[s.saveButton, saving && { opacity: 0.6 }]}>{saving ? <ActivityIndicator color={ink}/> : <Text style={s.saveText}>SAVE PROFILE</Text>}</Pressable><View style={s.resetSection}><Text style={s.fieldLabel}>PASSWORD</Text><Text style={s.anonymousNote}>Send a reset link to {user?.email}.</Text><Pressable disabled={resetting} onPress={() => void requestReset()} style={s.resetButton}>{resetting ? <ActivityIndicator color={ink}/> : <Text style={s.saveText}>EMAIL PASSWORD RESET LINK</Text>}</Pressable>{!!resetMessage && <Text accessibilityRole="alert" style={s.anonymousNote}>{resetMessage}</Text>}</View></ScrollView></SafeAreaView></Modal>
  </SafeAreaView>;
}

function ProfileEventList({ title, events, empty }: { title: string; events: PageantEvent[]; empty: string }) {
  return <View>
    <View style={s.sectionHead}><Text style={s.sectionTitle}>{title}</Text><Text style={s.count}>{events.length}</Text></View>
    {events.length ? events.map(event => <Link key={event.id} href={{ pathname: '/event/[id]', params: { id: event.id } }} asChild>
      <Pressable style={s.ballotCard}>
        <View style={s.ballotTop}><Text style={s.ballotDate}>{event.status}</Text><Text style={s.open}>OPEN SCORECARD →</Text></View>
        <Text style={s.ballotEvent}>{event.name}</Text>
        <Text style={s.byline}>{formatEventDateTime(event.subtitle)} · {event.venue}</Text>
      </Pressable>
    </Link>) : <View style={s.empty}><Text style={s.emptyText}>{empty}</Text></View>}
  </View>;
}

const s = StyleSheet.create({accountActions:{flexDirection:'row',gap:8,marginTop:12},resetSection:{marginTop:12,borderTopWidth:1,borderTopColor:'#D8CCAC'},resetButton:{minHeight:44,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:gold,borderRadius:6,marginTop:10},safe:{flex:1,backgroundColor:paper},page:{padding:22,paddingBottom:100,maxWidth:600,alignSelf:'center',width:'100%'},top:{height:62,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},topActions:{flexDirection:'row',alignItems:'center',gap:7},kicker:{fontSize:9,fontWeight:'900',letterSpacing:1.3,color:muted},brand:{fontFamily:'Georgia',fontSize:23,fontWeight:'700',color:ink,marginTop:4},editButton:{backgroundColor:gold,paddingHorizontal:11,paddingVertical:8,borderRadius:5},editText:{fontSize:8,fontWeight:'900',letterSpacing:.8,color:ink},signOutButton:{paddingHorizontal:8,paddingVertical:8},signOutText:{fontSize:8,fontWeight:'900',letterSpacing:.7,color:muted},profileCard:{flexDirection:'row',alignItems:'center',gap:11,backgroundColor:'#151515',borderRadius:10,borderWidth:1,borderColor:gold,padding:11,marginTop:8},avatar:{width:34,height:34,borderRadius:17,backgroundColor:gold,alignItems:'center',justifyContent:'center'},initial:{fontFamily:'Georgia',fontSize:16,fontWeight:'700',color:ink},profileInfo:{flex:1,minWidth:0},username:{fontFamily:'Georgia',fontSize:15,fontWeight:'700',color:'#FFFFFF'},title:{fontSize:8,fontWeight:'800',letterSpacing:.4,color:gold,marginTop:2},profileCaption:{fontSize:8,color:'#E8E4DA',marginTop:4},anonymousNote:{fontSize:10,lineHeight:15,color:muted,marginTop:10,marginBottom:4},email:{fontSize:9,color:'#C7C0B0',marginTop:7},error:{fontSize:11,lineHeight:16,color:'#9C3535',marginTop:11},sectionHead:{flexDirection:'row',alignItems:'flex-end',justifyContent:'space-between',marginTop:28,marginBottom:12},sectionTitle:{fontFamily:'Georgia',fontSize:22,fontWeight:'700',color:ink,marginTop:5},count:{fontSize:11,fontWeight:'900',color:gold},ballotCard:{backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#D8CCAC',borderRadius:7,padding:14,marginBottom:10},ballotTop:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},ballotDate:{fontSize:9,fontWeight:'900',letterSpacing:.7,color:'#8B6A1E'},open:{fontSize:8,fontWeight:'900',letterSpacing:.5,color:gold},ballotEvent:{fontFamily:'Georgia',fontSize:18,fontWeight:'700',color:ink,marginTop:9},byline:{fontSize:10,color:muted,marginTop:4},ballotStats:{flexDirection:'row',gap:7,alignItems:'center',marginTop:11},stat:{fontSize:9,color:muted},statDot:{fontSize:10,color:gold},empty:{backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#D8CCAC',borderRadius:7,padding:22,alignItems:'center'},emptyTitle:{fontFamily:'Georgia',fontSize:17,fontWeight:'700',color:ink},emptyText:{fontSize:11,color:muted,textAlign:'center',marginTop:7},modalSafe:{flex:1,backgroundColor:paper},modalPage:{padding:22},cancel:{fontSize:9,fontWeight:'900',color:muted,padding:8},fieldLabel:{fontSize:9,fontWeight:'900',letterSpacing:1,color:muted,marginTop:18,marginBottom:7},field:{height:48,backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#D8CCAC',borderRadius:6,paddingHorizontal:11,fontSize:13,color:ink},saveButton:{height:48,alignItems:'center',justifyContent:'center',backgroundColor:gold,borderRadius:6,marginTop:24},saveText:{fontSize:10,fontWeight:'900',letterSpacing:.8,color:ink}});
