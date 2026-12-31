import { eventFieldTypography } from '@/constants/event-field-typography';
import { authErrorMessage } from '@/utils/auth-redirect';
import { Link } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { PageantEvent } from '@/constants/events';
import { useAuth } from '@/utils/auth-context';
import { createUserEvent, deleteUserEvent, loadEditorEventIds, loadUserEvents, subscribeToEvents, updateUserEvent } from '@/utils/user-events';
import PageNavigation from '@/components/page-navigation';
import AnnouncementBanner from '@/components/announcement-banner';
import { useAccountPrompt } from '@/components/account-prompt';
import EventEditors from '@/components/event-editors';
import EventDateTimeField from '@/components/event-date-time-field';
import { splitEventDateTime, validEventDateTime, formatEventDateTime } from '@/utils/event-date-time';
import EventJudges from '@/components/event-judges';

const ink = '#151515'; const muted = '#776E5B'; const paper = '#FAF9F6'; const gold = '#C6A24A';

export default function EventsScreen() {
  const { user } = useAuth();
  const showAccountPrompt = useAccountPrompt();
  const hasAccount = !!user && !user.is_anonymous;
  const [editableIds, setEditableIds] = useState<string[]>([]);
  useEffect(()=> {
    if (!user || user.is_anonymous) { setEditableIds([]); return; }
    void loadEditorEventIds(user.id).then(setEditableIds).catch(()=> setEditableIds([]));
  }, [user]);
  const [events, setEvents] = useState<PageantEvent[]>([]);
  const [query, setQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [editing, setEditing] = useState<PageantEvent | null>(null);
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [legacyDate, setLegacyDate] = useState('');
  const [venue, setVenue] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const formScrollRef = useRef<ScrollViewInstance | null>(null);

  const refresh = useCallback(async () => {
    try { setEvents(await loadUserEvents()); setError(''); }
    catch (value) { setError(value instanceof Error ? value.message : 'Could not load shared events.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    void refresh();
    return subscribeToEvents(() => { void refresh(); });
  }, [refresh]);

  const filtered = useMemo(() => events.filter((event) => `${event.name} ${event.subtitle} ${event.venue}`.toLowerCase().includes(query.toLowerCase())), [events, query]);
  const openCreate = () => { if (!hasAccount) { showAccountPrompt(); return; } setEditing(null); setName(''); setDate(''); setTime(''); setLegacyDate(''); setVenue(''); setError(''); setFormOpen(true); };
  const openEdit = (event: PageantEvent) => { setEditing(event); setName(event.name); const parts = splitEventDateTime(event.subtitle); setDate(parts.date); setTime(parts.time); setLegacyDate(parts.legacy); setVenue(event.venue); setError(''); setFormOpen(true); };

  const saveEvent = async () => {
    const eventName = name.trim();
    if (!eventName || !user) return;
    if (!validEventDateTime(date.trim(), time.trim())) { setError('Enter a valid date and time. Use YYYY-MM-DD and HH:MM on mobile.'); return; }
    const eventDate = date.trim() ? `${date.trim()}${time.trim() ? `T${time.trim()}` : ''}` : legacyDate || 'Date to be announced';
    setBusy(true); setError('');
    try {
      if (editing) {
        await updateUserEvent(editing.id, { name: eventName, subtitle: eventDate, venue: venue.trim() || 'Venue to be announced' });
      } else {
        const created = await createUserEvent(user.id, { name: eventName, subtitle: eventDate, venue: venue.trim() || 'Venue to be announced', status: 'UPCOMING', color: '#F5EEDC' });
        setEvents((old) => [created, ...old]);
      }
      await refresh();
      setFormOpen(false);
    } catch (value) {
      setError(authErrorMessage(value, 'Could not save this event.'));
    } finally { setBusy(false); }
  };

  const removeEvent = async () => {
    if (!editing || !user) return;
    setBusy(true); setError('');
    try {
      await deleteUserEvent(editing.id, user.id);
      setEvents((old) => old.filter((event) => event.id !== editing.id));
      setDeleteConfirmOpen(false); setFormOpen(false); setEditing(null);
    } catch (value) {
      setError(value instanceof Error ? value.message : 'Could not delete this event.');
    } finally { setBusy(false); }
  };

  return <SafeAreaView style={s.safe} edges={['top']}><ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
    <AnnouncementBanner />
    <PageNavigation underBanner />
    <Text style={s.browseTitle}>Find your next event.</Text>
    <View style={s.searchRow}><View style={s.search}><Text style={s.searchIcon}>⌕</Text><TextInput value={query} onChangeText={setQuery} placeholder="Search events or venues" placeholderTextColor="#8A8A80" style={s.input} returnKeyType="search" clearButtonMode="while-editing" /></View><Pressable onPress={openCreate} style={s.addEvent}><Text style={s.addEventText}>＋ EVENT</Text></Pressable></View>
    <View style={s.section}><Text style={s.sectionTitle}>{query ? 'SEARCH RESULTS' : 'SHARED EVENTS'}</Text><Text style={s.count}>{filtered.length} EVENTS</Text></View>
    {loading ? <ActivityIndicator color={gold} style={s.loader} /> : filtered.map((event) => <View key={event.id} style={s.card}>
      <View style={s.cardTitleRow}><Link href={{ pathname: '/event/[id]', params: { id: event.id } }} asChild><Pressable style={{flex:1,minWidth:0}}><Text style={s.eventName}>{event.name}</Text></Pressable></Link><View style={s.cardActions}><Text style={[s.status, event.status === 'LIVE NOW' && s.live]}>{event.status}</Text>{(!hasAccount || event.ownerId === user?.id || editableIds.includes(event.id)) && <Pressable onPress={() => hasAccount ? openEdit(event) : showAccountPrompt()}><Text style={s.editEvent}>EDIT</Text></Pressable>}</View></View>
      <Link href={{ pathname: '/event/[id]', params: { id: event.id } }} asChild><Pressable><Text style={s.eventMeta}>{formatEventDateTime(event.subtitle)}</Text><Text style={s.venue}>{event.venue}</Text><View style={s.cardFoot}><Text style={s.open}>OPEN SCORECARD　→</Text></View></Pressable></Link>
    </View>)}
    {!loading && filtered.length === 0 && <View style={s.empty}><Text style={s.emptyTitle}>{query ? 'No events found' : 'No shared events yet'}</Text><Text style={s.emptyCopy}>{query ? 'Try another event name or venue.' : 'Create the first event and invite your judging panel.'}</Text>{!query && <Pressable onPress={openCreate} style={s.emptyCreate}><Text style={s.emptyCreateText}>CREATE AN EVENT</Text></Pressable>}</View>}
    {Boolean(error) && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
  </ScrollView>
  <Modal visible={formOpen} animationType="slide" presentationStyle="pageSheet" onShow={()=>{setTimeout(()=>formScrollRef.current?.scrollTo({y:0,animated:false}),120)}} onRequestClose={() => setFormOpen(false)}><SafeAreaView style={s.modalSafe}><ScrollView ref={formScrollRef} contentContainerStyle={s.modalPage} keyboardShouldPersistTaps="handled"><View style={s.modalHeader}><View><Text style={s.kicker}>EVENT SETUP</Text><Text style={s.modalTitle}>{editing ? 'Edit event' : 'Add an event'}</Text></View><Pressable onPress={() => setFormOpen(false)} style={s.cancel}><Text style={s.cancelText}>CANCEL</Text></Pressable></View><Text style={s.fieldLabel}>EVENT NAME</Text><TextInput value={name} onChangeText={setName} placeholder="Pageant name" placeholderTextColor={muted} style={s.field} /><EventDateTimeField date={date} time={time} onDateChange={value => { setDate(value); setLegacyDate(''); }} onTimeChange={value => { setTime(value); setLegacyDate(''); }} />{Boolean(legacyDate) && <Text style={s.eventMeta}>Existing date: {legacyDate}</Text>}<Text style={s.fieldLabel}>VENUE</Text><TextInput value={venue} onChangeText={setVenue} placeholder="Venue name" placeholderTextColor={muted} style={s.field} />{Boolean(error) && <Text style={s.error}>{error}</Text>}{hasAccount && editing?.ownerId===user?.id && <EventEditors eventId={editing.id} />}{hasAccount && editing && (editing.ownerId===user?.id || editableIds.includes(editing.id)) && <EventJudges eventId={editing.id} />}<Pressable disabled={!name.trim() || busy} onPress={saveEvent} style={[s.saveEvent, (!name.trim() || busy) && s.disabled]}>{busy ? <ActivityIndicator color={ink} /> : <Text style={s.saveEventText}>{editing ? 'SAVE EVENT' : 'CREATE EVENT'}</Text>}</Pressable>{hasAccount && editing?.ownerId===user?.id&&<Pressable onPress={()=>{setError('');setDeleteConfirmOpen(true);}} style={{height:44,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:'#B34646',borderRadius:6,marginTop:12}}><Text style={{fontSize:10,fontWeight:'900',letterSpacing:.8,color:'#9C3535'}}>DELETE EVENT</Text></Pressable>}</ScrollView></SafeAreaView></Modal>
  <Modal visible={deleteConfirmOpen} animationType="fade" transparent presentationStyle="overFullScreen" onRequestClose={()=>setDeleteConfirmOpen(false)}><View style={{flex:1,backgroundColor:'rgba(0,0,0,0.48)',justifyContent:'center',padding:24}}><View style={{backgroundColor:'#FAF9F6',borderRadius:9,borderWidth:1,borderColor:gold,padding:22,maxWidth:420,width:'100%',alignSelf:'center'}}><Text style={s.kicker}>PERMANENT CHANGE</Text><Text style={[s.modalTitle,{fontSize:22,marginTop:8}]}>Delete this event?</Text><Text style={{fontSize:13,lineHeight:19,color:ink,marginTop:10}}>{editing?.name} and all ballots submitted to it will be permanently deleted. This cannot be undone.</Text>{Boolean(error)&&<Text accessibilityRole="alert" style={s.error}>{error}</Text>}<View style={{flexDirection:'row',gap:10,marginTop:20}}><Pressable disabled={busy} onPress={()=>setDeleteConfirmOpen(false)} style={{height:44,flex:1,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:'#D8CCAC',borderRadius:5}}><Text style={{fontSize:10,fontWeight:'900',letterSpacing:.7,color:ink}}>CANCEL</Text></Pressable><Pressable disabled={busy} onPress={()=>void removeEvent()} style={{height:44,flex:1,alignItems:'center',justifyContent:'center',backgroundColor:'#9C3535',borderRadius:5,opacity:busy ? 0.65 : 1}}>{busy?<ActivityIndicator color="#FFFFFF"/>:<Text style={{fontSize:10,fontWeight:'900',letterSpacing:.7,color:'#FFFFFF'}}>DELETE EVENT</Text>}</Pressable></View></View></View></Modal>
  </SafeAreaView>;
}

const s = StyleSheet.create({safe:{flex:1,backgroundColor:paper},page:{padding:22,paddingBottom:100,maxWidth:600,alignSelf:'center',width:'100%'},top:{height:62,flexDirection:'row',justifyContent:'space-between',alignItems:'center'},kicker:{fontSize:9,fontWeight:'800',letterSpacing:1.4,color:muted},brand:{fontFamily:'Georgia',fontWeight:'700',fontSize:22,color:gold,marginTop:4},addEvent:{height:48,alignItems:'center',justifyContent:'center',backgroundColor:gold,borderRadius:5,paddingHorizontal:12},addEventText:{fontSize:9,fontWeight:'900',letterSpacing:.7,color:ink},announcement:{backgroundColor:'#151515',borderWidth:1,borderColor:gold,borderRadius:7,padding:6,marginTop:5,marginBottom:23},announcementInner:{minHeight:228,alignItems:'center',justifyContent:'center',backgroundColor:'#1B1A17',borderWidth:1,borderColor:gold,paddingHorizontal:16,paddingVertical:20},announcementKicker:{fontSize:8,fontWeight:'900',letterSpacing:2,color:gold,textAlign:'center'},posterRule:{width:54,height:1,backgroundColor:gold,marginVertical:12},title:{fontFamily:'Georgia',fontSize:37,lineHeight:42,fontWeight:'700',color:'#FFFFFF',marginTop:0,textAlign:'center',width:'100%'},announcementLabel:{fontSize:9,fontWeight:'900',letterSpacing:1.6,color:gold,marginTop:11,textAlign:'center'},posterRuleBottom:{marginTop:16,marginBottom:9},announcementFooter:{fontSize:7,fontWeight:'900',letterSpacing:1.2,color:'#D9CCA7',textAlign:'center'},browseTitle:{fontFamily:'Georgia',fontSize:20,fontWeight:'700',color:ink,marginTop:17,marginBottom:10},subtitle:{fontSize:12,lineHeight:18,color:'#EEEAE0',marginTop:10,marginBottom:0,textAlign:'center',maxWidth:380},searchRow:{height:48,flexDirection:'row',alignItems:'center',gap:8},search:{flex:1,minWidth:0,height:48,flexDirection:'row',alignItems:'center',backgroundColor:'#FFF',borderWidth:1,borderColor:gold,borderRadius:5,paddingHorizontal:12,gap:8},searchIcon:{fontSize:24,color:gold},input:{flex:1,fontSize:13,color:ink},section:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginTop:25,marginBottom:10},sectionTitle:{fontSize:9,fontWeight:'900',letterSpacing:1.3,color:muted},count:{fontSize:9,fontWeight:'800',color:muted},loader:{marginVertical:36},card:{padding:16,borderRadius:7,borderWidth:1,borderColor:'#D8CCAC',marginBottom:11,backgroundColor:'#FFFFFF'},cardTitleRow:{flexDirection:'row',alignItems:'center',gap:12},cardActions:{flexDirection:'row',alignItems:'center',gap:12},cardKicker:{fontSize:8,fontWeight:'900',letterSpacing:1,color:'#8B6A1E'},status:{fontSize:8,fontWeight:'900',letterSpacing:.7,color:'#777'},live:{color:'#8B6A1E'},editEvent:{fontSize:9,fontWeight:'900',letterSpacing:.8,color:'#8B6A1E'},eventName:{flexShrink:1,fontFamily:'Georgia',fontSize:22,fontWeight:'700',color:ink,marginTop:0},eventMeta:{fontSize:11,color:'#655F53',marginTop:5},cardFoot:{borderTopWidth:1,borderTopColor:'#EEE7DE',marginTop:15,paddingTop:11,flexDirection:'row',alignItems:'center',justifyContent:'flex-end'},venue:{fontSize:11,color:'#655F53',marginTop:3},open:{fontSize:8,fontWeight:'900',letterSpacing:.7,color:gold},empty:{alignItems:'center',padding:34,backgroundColor:'#FFF',borderRadius:6,borderWidth:1,borderColor:'#D6DCD6',marginTop:7},emptyTitle:{fontFamily:'Georgia',fontSize:18,fontWeight:'700',color:ink,marginTop:8},emptyCopy:{fontSize:11,color:muted,marginTop:4,textAlign:'center'},emptyCreate:{paddingVertical:10,paddingHorizontal:14,backgroundColor:gold,borderRadius:5,marginTop:16},emptyCreateText:{fontSize:9,fontWeight:'900',color:ink,letterSpacing:.7},error:{fontSize:11,lineHeight:16,color:'#9C3535',marginTop:12},footer:{fontSize:10,lineHeight:16,textAlign:'center',color:muted,marginTop:21},modalSafe:{flex:1,backgroundColor:'#FAF9F6'},modalPage:{padding:22,paddingBottom:40},modalHeader:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:24},modalTitle:{fontFamily:'Georgia',fontWeight:'700',fontSize:26,color:ink,marginTop:5},cancel:{padding:8},cancelText:{fontSize:9,fontWeight:'900',color:muted},fieldLabel:{fontSize:9,fontWeight:'900',letterSpacing:1,color:muted,marginTop:17,marginBottom:7},field:{height:48,borderWidth:1,borderColor:'#D8CCAC',borderRadius:6,paddingHorizontal:12,backgroundColor:'#FFFFFF',...eventFieldTypography,color:ink},saveEvent:{height:48,alignItems:'center',justifyContent:'center',backgroundColor:gold,borderRadius:6,marginTop:24},saveEventText:{fontSize:10,fontWeight:'900',letterSpacing:1,color:ink},disabled:{opacity:.45}});
