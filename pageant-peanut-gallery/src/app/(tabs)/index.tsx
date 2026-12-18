import { Link } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { PageantEvent } from '@/constants/events';
import { useAuth } from '@/utils/auth-context';
import { createUserEvent, loadUserEvents, subscribeToEvents, updateUserEvent } from '@/utils/user-events';

const ink = '#151515'; const muted = '#776E5B'; const paper = '#FAF9F6'; const gold = '#C6A24A';

export default function EventsScreen() {
  const { user } = useAuth();
  const [events, setEvents] = useState<PageantEvent[]>([]);
  const [query, setQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<PageantEvent | null>(null);
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [venue, setVenue] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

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
  const openCreate = () => { setEditing(null); setName(''); setDate(''); setVenue(''); setError(''); setFormOpen(true); };
  const openEdit = (event: PageantEvent) => { setEditing(event); setName(event.name); setDate(event.subtitle); setVenue(event.venue); setError(''); setFormOpen(true); };

  const saveEvent = async () => {
    const eventName = name.trim();
    if (!eventName || !user) return;
    setBusy(true); setError('');
    try {
      if (editing) {
        await updateUserEvent(editing.id, user.id, { name: eventName, subtitle: date.trim() || 'Date to be announced', venue: venue.trim() || 'Venue to be announced' });
      } else {
        const created = await createUserEvent(user.id, { name: eventName, subtitle: date.trim() || 'Date to be announced', venue: venue.trim() || 'Venue to be announced', status: 'UPCOMING', color: '#F5EEDC' });
        setEvents((old) => [created, ...old]);
      }
      await refresh();
      setFormOpen(false);
    } catch (value) {
      setError(value instanceof Error ? value.message : 'Could not save this event.');
    } finally { setBusy(false); }
  };

  return <SafeAreaView style={s.safe} edges={['top']}><ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
    <View style={s.top}><View><Text style={s.kicker}>PAGEANT PEANUT GALLERY</Text><Text style={s.brand}>Event scorebooks</Text></View><Pressable onPress={openCreate} style={s.addEvent}><Text style={s.addEventText}>＋ EVENT</Text></Pressable></View>
    <Text style={s.title}>Find your{ '\n'}next event.</Text><Text style={s.subtitle}>Search shared pageants, join a judging panel, and watch the scores come together live.</Text>
    <View style={s.search}><Text style={s.searchIcon}>⌕</Text><TextInput value={query} onChangeText={setQuery} placeholder="Search shared events or venues" placeholderTextColor="#8A8A80" style={s.input} returnKeyType="search" clearButtonMode="while-editing" /></View>
    <View style={s.section}><Text style={s.sectionTitle}>{query ? 'SEARCH RESULTS' : 'SHARED EVENTS'}</Text><Text style={s.count}>{filtered.length} EVENTS</Text></View>
    {loading ? <ActivityIndicator color={gold} style={s.loader} /> : filtered.map((event, index) => <View key={event.id} style={s.card}>
      <View style={s.cardHead}><Text style={s.cardKicker}>EVENT {String(index + 1).padStart(2, '0')} · SCOREBOOK</Text><View style={s.cardActions}><Text style={[s.status, event.status === 'LIVE NOW' && s.live]}>{event.status}</Text>{event.ownerId === user?.id && <Pressable onPress={() => openEdit(event)}><Text style={s.editEvent}>EDIT</Text></Pressable>}</View></View>
      <Link href={{ pathname: '/event/[id]', params: { id: event.id } }} asChild><Pressable><Text style={s.eventName}>{event.name}</Text><Text style={s.eventMeta}>{event.subtitle}</Text><View style={s.cardFoot}><Text style={s.venue}>{event.venue}</Text><Text style={s.open}>OPEN SCORECARD　→</Text></View></Pressable></Link>
    </View>)}
    {!loading && filtered.length === 0 && <View style={s.empty}><Text style={s.emptyTitle}>{query ? 'No events found' : 'No shared events yet'}</Text><Text style={s.emptyCopy}>{query ? 'Try another event name or venue.' : 'Create the first event and invite your judging panel.'}</Text>{!query && <Pressable onPress={openCreate} style={s.emptyCreate}><Text style={s.emptyCreateText}>CREATE AN EVENT</Text></Pressable>}</View>}
    {Boolean(error) && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    <Text style={s.footer}>One event, one scorebook. Keep the judging delightfully unofficial.</Text>
  </ScrollView>
  <Modal visible={formOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setFormOpen(false)}><SafeAreaView style={s.modalSafe}><ScrollView contentContainerStyle={s.modalPage} keyboardShouldPersistTaps="handled"><View style={s.modalHeader}><View><Text style={s.kicker}>EVENT SETUP</Text><Text style={s.modalTitle}>{editing ? 'Edit event' : 'Add an event'}</Text></View><Pressable onPress={() => setFormOpen(false)} style={s.cancel}><Text style={s.cancelText}>CANCEL</Text></Pressable></View><Text style={s.fieldLabel}>EVENT NAME</Text><TextInput autoFocus value={name} onChangeText={setName} placeholder="Pageant name" placeholderTextColor={muted} style={s.field} /><Text style={s.fieldLabel}>DATE AND TIME</Text><TextInput value={date} onChangeText={setDate} placeholder="e.g. Saturday, August 8 · 6:00 PM" placeholderTextColor={muted} style={s.field} /><Text style={s.fieldLabel}>VENUE</Text><TextInput value={venue} onChangeText={setVenue} placeholder="Venue name" placeholderTextColor={muted} style={s.field} />{Boolean(error) && <Text style={s.error}>{error}</Text>}<Pressable disabled={!name.trim() || busy} onPress={saveEvent} style={[s.saveEvent, (!name.trim() || busy) && s.disabled]}>{busy ? <ActivityIndicator color={ink} /> : <Text style={s.saveEventText}>{editing ? 'SAVE EVENT' : 'CREATE EVENT'}</Text>}</Pressable></ScrollView></SafeAreaView></Modal>
  </SafeAreaView>;
}

const s = StyleSheet.create({safe:{flex:1,backgroundColor:paper},page:{padding:22,paddingBottom:40,maxWidth:600,alignSelf:'center',width:'100%'},top:{height:62,flexDirection:'row',justifyContent:'space-between',alignItems:'center'},kicker:{fontSize:9,fontWeight:'800',letterSpacing:1.4,color:muted},brand:{fontFamily:'Georgia',fontWeight:'700',fontSize:22,color:gold,marginTop:4},addEvent:{backgroundColor:gold,borderRadius:5,paddingHorizontal:12,paddingVertical:9},addEventText:{fontSize:9,fontWeight:'900',letterSpacing:.7,color:ink},title:{fontFamily:'Georgia',fontSize:38,lineHeight:41,fontWeight:'700',color:ink,marginTop:26},subtitle:{fontSize:13,lineHeight:20,color:'#625F59',marginTop:10,marginBottom:20},search:{height:48,flexDirection:'row',alignItems:'center',backgroundColor:'#FFF',borderWidth:1,borderColor:gold,borderRadius:5,paddingHorizontal:12,gap:8},searchIcon:{fontSize:24,color:gold},input:{flex:1,fontSize:13,color:ink},section:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginTop:25,marginBottom:10},sectionTitle:{fontSize:9,fontWeight:'900',letterSpacing:1.3,color:muted},count:{fontSize:9,fontWeight:'800',color:muted},loader:{marginVertical:36},card:{padding:16,borderRadius:7,borderWidth:1,borderColor:'#D8CCAC',marginBottom:11,backgroundColor:'#FFFFFF'},cardHead:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},cardActions:{flexDirection:'row',alignItems:'center',gap:12},cardKicker:{fontSize:8,fontWeight:'900',letterSpacing:1,color:'#8B6A1E'},status:{fontSize:8,fontWeight:'900',letterSpacing:.7,color:'#777'},live:{color:'#8B6A1E'},editEvent:{fontSize:9,fontWeight:'900',letterSpacing:.8,color:'#8B6A1E'},eventName:{fontFamily:'Georgia',fontSize:22,fontWeight:'700',color:ink,marginTop:15},eventMeta:{fontSize:11,color:'#655F53',marginTop:5},cardFoot:{borderTopWidth:1,borderTopColor:'#EEE7DE',marginTop:15,paddingTop:11,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},venue:{fontSize:9,color:'#655F53'},open:{fontSize:8,fontWeight:'900',letterSpacing:.7,color:gold},empty:{alignItems:'center',padding:34,backgroundColor:'#FFF',borderRadius:6,borderWidth:1,borderColor:'#D6DCD6',marginTop:7},emptyTitle:{fontFamily:'Georgia',fontSize:18,fontWeight:'700',color:ink,marginTop:8},emptyCopy:{fontSize:11,color:muted,marginTop:4,textAlign:'center'},emptyCreate:{paddingVertical:10,paddingHorizontal:14,backgroundColor:gold,borderRadius:5,marginTop:16},emptyCreateText:{fontSize:9,fontWeight:'900',color:ink,letterSpacing:.7},error:{fontSize:11,lineHeight:16,color:'#9C3535',marginTop:12},footer:{fontSize:10,lineHeight:16,textAlign:'center',color:muted,marginTop:21},modalSafe:{flex:1,backgroundColor:'#FAF9F6'},modalPage:{padding:22,paddingBottom:40},modalHeader:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:24},modalTitle:{fontFamily:'Georgia',fontWeight:'700',fontSize:26,color:ink,marginTop:5},cancel:{padding:8},cancelText:{fontSize:9,fontWeight:'900',color:muted},fieldLabel:{fontSize:9,fontWeight:'900',letterSpacing:1,color:muted,marginTop:17,marginBottom:7},field:{height:48,borderWidth:1,borderColor:'#D8CCAC',borderRadius:6,paddingHorizontal:12,backgroundColor:'#FFFFFF',fontSize:13,color:ink},saveEvent:{height:48,alignItems:'center',justifyContent:'center',backgroundColor:gold,borderRadius:6,marginTop:24},saveEventText:{fontSize:10,fontWeight:'900',letterSpacing:1,color:ink},disabled:{opacity:.45}});
