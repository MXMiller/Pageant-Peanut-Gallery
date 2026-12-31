import { formatEventDateTime } from '@/utils/event-date-time';
import { useEffect, useMemo, useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import * as Linking from 'expo-linking';
import { defaultCategories, defaultContestants, type EventCategory, type PageantEvent } from '@/constants/events';
import { loadUserEvent, loadEditorEventIds, loadEventRole, subscribeToEvents, updateEventScorecard, type EventDisplayRole } from '@/utils/user-events';
import { loadEventDraft, saveEventDraft, loadEventBallots, submitEventBallot, subscribeToEventBallots, type EventDraft, type SubmittedBallot } from '@/utils/event-persistence';
import { useAccountPrompt } from '@/components/account-prompt';
import { useAuth } from '@/utils/auth-context';
import { loadUserProfile } from '@/utils/user-profile';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import * as Clipboard from 'expo-clipboard';
import { authErrorMessage } from '@/utils/auth-redirect';
import { SafeAreaView } from 'react-native-safe-area-context';

const ink = '#151515';
const gold = '#C6A24A';
const muted = '#827E78';
const paper = '#FFF8E8';
const pink = '#F2A9B8';
let nextCustomCategoryId = 0;


function personNameForWinner(ballot: Pick<SubmittedBallot, 'winners' | 'contestants'>, awardId: string) {
  const winnerId = ballot.winners[awardId];
  return ballot.contestants.find((person) => person.number === winnerId)?.name ?? 'No winner';
}

export default function EventScorecardScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const eventId = id ?? '';
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const compactScorecardHeader = screenWidth < 520;
  const goBackToEvents = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  };
  const { user } = useAuth();
  const showAccountPrompt = useAccountPrompt();
  const [editableIds, setEditableIds] = useState<string[]>([]);
  useEffect(() => {
    if (!user || user.is_anonymous) { setEditableIds([]); return; }
    void loadEditorEventIds(user.id).then(setEditableIds).catch(() => setEditableIds([]));
  }, [user]);
  useEffect(() => {
    let mounted = true;
    setJudgeTitle(user?.is_anonymous ? 'Peanut Gallery' : null);
    setRoleError(false);
    if (user && !user.is_anonymous && eventId) {
      void loadEventRole(eventId, user.id).then(role => { if (mounted) setJudgeTitle(role); }).catch(() => { if (mounted) setRoleError(true); });
    }
    return () => { mounted = false; };
  }, [eventId, user]);
  const canEdit = !!user && !user.is_anonymous && !!eventId && (editableIds.includes(eventId));
  const [event, setEvent] = useState<PageantEvent | null>(null);
  const [contestants, setContestants] = useState(defaultContestants);
  const [ledgerWidth, setLedgerWidth] = useState(0);
  const contestantColumnWidth = Math.max(78, (ledgerWidth - 162) / Math.max(1, contestants.length));
  const [categories, setCategories] = useState(defaultCategories);
  const shareAnchor = useRef<React.ElementRef<typeof View>>(null);
  const [sharePosition, setSharePosition] = useState({ top: 0, right: 0 });
  const [shareOpen, setShareOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [scores, setScores] = useState<Record<string, number[]>>({});
  const [winners, setWinners] = useState<Record<string, string>>({});
  const [ballots, setBallots] = useState<SubmittedBallot[]>([]);
  const [judgeName, setJudgeName] = useState('');
  const [judgeTitle, setJudgeTitle] = useState<EventDisplayRole | null>(null);
  const [roleError, setRoleError] = useState(false);
  const [loadingEvent, setLoadingEvent] = useState(true);
  const [error, setError] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [expandedBallot, setExpandedBallot] = useState<string | null>(null);
  const [manageOpen, setManageOpen] = useState(false);
  const [savingScorecard, setSavingScorecard] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingName, setEditingName] = useState<string | null>(null);
  const [loadedEventId, setLoadedEventId] = useState<string | null>(null);
  const editorScrollRef = useRef<ScrollViewInstance | null>(null);
  const editorRowY = useRef<Record<string, number>>({});
  const [active, setActive] = useState(0);
  const [activeCategory, setActiveCategory] = useState(0);
  const [showStarted, setShowStarted] = useState(false);
  const [saved, setSaved] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const shareToastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (shareToastTimer.current) clearTimeout(shareToastTimer.current); }, []);

  useEffect(() => {
    let mounted = true;
    if (!user) return;
    setLoadingEvent(true); setLoadedEventId(null); setEvent(null); setError('');
    Promise.all([loadUserEvent(eventId), loadEventDraft(eventId, user.id), loadEventBallots(eventId)])
      .then(([found, draft, savedBallots]) => {
        if (!mounted) return;
        if (!found) { setError('This event could not be found. It may have been removed.'); return; }
        setEvent(found);
        setCategories(found.categories.length ? found.categories : defaultCategories);
        setContestants(found.contestants.length ? found.contestants : defaultContestants);
        const ownSubmittedBallot = savedBallots.find((ballot) => ballot.judgeId === user.id);
        setScores(draft?.scores ?? ownSubmittedBallot?.scores ?? {}); setWinners(draft?.winners ?? ownSubmittedBallot?.winners ?? {});
        setBallots(savedBallots); setJudgeName(user.is_anonymous ? `Anonymous ${user.id.slice(0, 8)}` : '');
        if (!user.is_anonymous) {
          void loadUserProfile(user.id).then(profile => {
            if (mounted) { setJudgeName(profile.username); }
          }).catch(() => undefined);
        }
        setLoadedEventId(eventId);
      }).catch((value: unknown) => {
        if (mounted) setError(value instanceof Error ? value.message : 'Could not load this event.');
      }).finally(() => { if (mounted) setLoadingEvent(false); });
    return () => { mounted = false; };
  }, [eventId, user]);

  useEffect(() => {
    if (!eventId) return;
    const unsubscribeBallots = subscribeToEventBallots(eventId, () => {
      void loadEventBallots(eventId).then(setBallots).catch((value: unknown) => setError(value instanceof Error ? value.message : 'Could not refresh ballots.'));
    });
    const unsubscribeEvents = subscribeToEvents(() => {
      void loadUserEvent(eventId).then((found) => {
        if (found) { setEvent(found); setCategories(found.categories); setContestants(found.contestants); }
      }).catch(() => undefined);
    });
    return () => { unsubscribeBallots(); unsubscribeEvents(); };
  }, [eventId]);

  useEffect(() => {
    if (loadedEventId !== eventId || !user) return;
    const draft: EventDraft = { categories, scores, contestants, winners };
    void saveEventDraft(eventId, user.id, draft).catch((value) => console.warn('Could not save this ballot draft', value));
  }, [eventId, user, loadedEventId, categories, scores, contestants, winners]);
  const contestant = contestants[active] ?? contestants[0];
  const defaults = () => categories.map(() => 0);
  const current = scores[contestant.number] ?? defaults();
  const averageFor = (categoryId: string, contestantNumber: string) => {
    const values = ballots.flatMap((ballot) => {
      const index = ballot.categories.findIndex((category) => category.id === categoryId);
      if (index < 0 || !ballot.contestants.some((person) => person.number === contestantNumber)) return [];
      const value = ballot.scores[contestantNumber]?.[index];
      return typeof value === 'number' ? [value] : [];
    });
    if (!values.length) return null;
    return Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10;
  };
  const scoreCategories = categories.filter((category) => category.kind === 'score');
  const draftScoreFor = (category: EventCategory, contestantNumber: string) => {
    const categoryIndex = categories.findIndex((entry) => entry.id === category.id);
    return scores[contestantNumber]?.[categoryIndex] ?? 0;
  };
  const draftTotalFor = (contestantNumber: string) => scoreCategories.reduce((sum, category) => sum + draftScoreFor(category, contestantNumber), 0);
  const maximumPossiblePoints = ballots.reduce((sum, ballot) =>
    sum + ballot.categories.filter((category) => category.kind === 'score').length * 10,
  0);
  const leaderboard = useMemo(() => contestants.map((person) => {
    const categoryAverages = scoreCategories.map((category) => averageFor(category.id, person.number)).filter((value): value is number => value !== null);
    const sorted = [...categoryAverages].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    const median = sorted.length === 0 ? 0 : sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    const totalScore = ballots.reduce((total, ballot) => {
      const ballotContestant = ballot.contestants.find((entry) => entry.number === person.number);
      if (!ballotContestant) return total;
      const contestantScores = ballot.scores[ballotContestant.number] ?? [];
      return total + ballot.categories.reduce((ballotTotal, category, index) =>
        ballotTotal + (category.kind === 'score' ? contestantScores[index] ?? 0 : 0),
      0);
    }, 0);
    return { ...person, score: totalScore, median };
  }).sort((a, b) => b.score - a.score || b.median - a.median), [ballots, contestants, categories]);
  const awardVotes = (awardId: string) => {
    const counts: Record<string, number> = {};
    for (const ballot of ballots) {
      const pick = ballot.winners[awardId];
      if (pick && contestants.some(person => person.number === pick)) {
        counts[pick] = (counts[pick] ?? 0) + 1;
      }
    }
    return counts;
  };
  const awardPickCount = (awardId: string) => Math.max(0, ...Object.values(awardVotes(awardId)));
  const displayedAwards = categories.filter((category) => category.kind === 'award').sort((a, b) => awardPickCount(a.id) - awardPickCount(b.id));
  const existingNameBallot = ballots.find((ballot) => ballot.judgeId === user?.id);
  const popularAwardWinner = (awardId: string) => {
    const counts = awardVotes(awardId);
    const votes = Math.max(0, ...Object.values(counts));
    const names = contestants.filter(person => votes > 0 && counts[person.number] === votes).map(person => person.name);
    return { names, votes };
  };
  const update = (index: number, delta: number) => setScores((prev) => {
    const next = [...(prev[contestant.number] ?? defaults())];
    next[index] = Math.max(0, Math.min(10, next[index] + delta));
    return { ...prev, [contestant.number]: next };
  });
  const chooseContestant = (index: number) => { setActive(index); setSaved(false); };
  const revealEditorRow = (key: string) => { setTimeout(() => { const y = editorRowY.current[key]; if (y !== undefined) editorScrollRef.current?.scrollTo({ y: Math.max(0, y - 48), animated: true }); }, 250); };
  const selectedCategory = categories[activeCategory];
  const addCategory = (kind: 'score' | 'award' = 'score') => {
    const newIndex = categories.length;
    setCategories((old) => [...old, { id: `custom-${Date.now()}-${nextCustomCategoryId++}`, name: '', hint: kind === 'award' ? 'Single-winner award' : 'Custom event category', kind }]);
    setScores((old) => Object.fromEntries(Object.entries(old).map(([key, values]) => [key, [...values, 0]])));
    if (kind === 'score') setActiveCategory(newIndex);
  };
  const moveCategory = (index: number, direction: -1 | 1) => {
    const groupIndices = categories.map((category, i) => category.kind === categories[index]?.kind ? i : -1).filter((i) => i >= 0);
    const groupPosition = groupIndices.indexOf(index);
    const target = groupIndices[groupPosition + direction];
    if (target === undefined) return;
    setCategories((old) => { const next = [...old]; [next[index], next[target]] = [next[target], next[index]]; return next; });
    setScores((old) => Object.fromEntries(Object.entries(old).map(([key, values]) => { const next = [...values]; [next[index], next[target]] = [next[target] ?? 0, next[index] ?? 0]; return [key, next]; })));
    setActiveCategory(target);
  };
  const removeCategory = (index: number) => {
    if (categories.length <= 1) return;
    setCategories((old) => old.filter((_, i) => i !== index));
    setScores((old) => Object.fromEntries(Object.entries(old).map(([key, values]) => [key, values.filter((_, i) => i !== index)])));
    setWinners((old) => { const next = { ...old }; delete next[categories[index].id]; return next; });
    setActiveCategory((current) => Math.min(current >= index ? Math.max(0, current - 1) : current, categories.length - 2));
  };
  const moveContestant = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= contestants.length) return;
    setContestants((old) => { const next = [...old]; [next[index], next[target]] = [next[target], next[index]]; return next; });
    setActive((current) => current === index ? target : current === target ? index : current);
  };
  const removeContestant = (index: number) => {
    if (contestants.length <= 1) return;
    const removed = contestants[index];
    setContestants((old) => old.filter((_, i) => i !== index));
    setScores((old) => { const next = { ...old }; delete next[removed.number]; return next; });
    setWinners((old) => Object.fromEntries(Object.entries(old).filter(([, winner]) => winner !== removed.number)));
    setActive((current) => Math.min(current >= index ? Math.max(0, current - 1) : current, contestants.length - 2));
  };

  const addContestant = () => {
    const number = String(Math.max(0, ...contestants.map((person) => Number(person.number))) + 1).padStart(2, '0');
    setContestants((old) => [...old, { name: '', number, color: '#F5EEDC' }]);
    setScores((old) => ({ ...old, [number]: categories.map(() => 0) }));
  };

  const saveScorecard = async () => {
    if (!event || !user) return;
    setSavingScorecard(true); setError('');
    try {
      await updateEventScorecard(event.id, categories, contestants);
      setManageOpen(false);
    } catch (value) {
      setError(authErrorMessage(value, 'Could not save this scorecard.'));
    } finally { setSavingScorecard(false); }
  };

  const eventLink = event ? Platform.OS === 'web' && typeof window !== 'undefined'
    ? `${window.location.origin}/event/${encodeURIComponent(event.id)}`
    : Linking.createURL(`/event/${encodeURIComponent(event.id)}`) : '';

  const openShareMenu = () => {
    shareAnchor.current?.measureInWindow((x, y, width, height) => {
      setSharePosition({
        top: Math.min(y + height + 4, Math.max(8, screenHeight - 108)),
        right: Math.max(8, screenWidth - x - width),
      });
      setQrOpen(false);
      setShareOpen(true);
    });
  };

  const copyEventLink = async () => {
    if (!event) return;
    const link = eventLink;
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined') {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(link);
        } else {
          const input = document.createElement('textarea');
          input.value = link;
          input.style.position = 'fixed';
          input.style.opacity = '0';
          document.body.appendChild(input);
          input.select();
          const copied = document.execCommand('copy');
          document.body.removeChild(input);
          if (!copied) throw new Error('Clipboard unavailable');
        }
      } else {
        await Clipboard.setStringAsync(link);
      }
      setShareOpen(false);
      setQrOpen(false);
      setShareCopied(true);
      if (shareToastTimer.current) clearTimeout(shareToastTimer.current);
      shareToastTimer.current = setTimeout(() => setShareCopied(false), 2200);
    } catch {
      setShareOpen(false);
      setError('Could not copy the event link. Check your clipboard permissions and try again.');
    }
  };

  const submitBallot = async () => {
    if (!event || !user) return;
    if (!user.is_anonymous && !judgeName) { setError('Your profile is still loading. Please try again.'); return; }
    setSubmitting(true); setError('');
    try {
      const profile = user.is_anonymous ? null : await loadUserProfile(user.id);
      const submittingName = profile?.username ?? `Anonymous ${user.id.slice(0, 8)}`;
      const ballot = await submitEventBallot(event.id, user.id, submittingName, {
        categories: categories.map((category) => ({ ...category })),
        scores: Object.fromEntries(Object.entries(scores).map(([number, values]) => [number, [...values]])),
        contestants: contestants.map((person) => ({ ...person })),
        winners: { ...winners },
      });
      setBallots((old) => [ballot, ...old.filter((item) => item.id !== ballot.id)]);
      setSaved(true); setShowStarted(true); setSubmitOpen(false);
    } catch (value) {
      const databaseError = typeof value === 'object' && value !== null
        ? value as { code?: unknown; message?: unknown; details?: unknown; hint?: unknown }
        : null;
      const databaseCode = typeof databaseError?.code === 'string' ? databaseError.code : '';
      const databaseMessage = typeof databaseError?.message === 'string' ? databaseError.message : '';
      if (databaseCode === '23505') {
        try { setBallots(await loadEventBallots(event.id)); } catch { /* Keep the local ballot list if refresh fails. */ }
        setError('A ballot already exists for this name at this event. Use the same browser or device session that submitted it to replace that ballot.');
      } else if (databaseCode === 'PGRST204' || databaseCode === '42703' || databaseCode === '42P10') {
        setError('Ballot resubmission needs a Supabase database update. Apply the newest SQL migration in this project, then try again.');
      } else if (databaseCode === '42501' && /permission denied/i.test(databaseMessage)) {
        setError('Ballot resubmission permissions need a Supabase database update. Apply the newest SQL migration in this project, then try again.');
      } else {
        const details = [databaseMessage, databaseError?.details, databaseError?.hint]
          .filter((part): part is string => typeof part === 'string' && part.length > 0)
          .join(' ');
        setError(details || (value instanceof Error ? value.message : 'Could not submit this ballot.'));
      }
    } finally { setSubmitting(false); }
  };
  const renderCategoryRow = (category: EventCategory, index: number) => {
    const groupIndices = categories.map((entry, i) => entry.kind === category.kind ? i : -1).filter((i) => i >= 0);
    const groupPosition = groupIndices.indexOf(index);
    return <View key={category.id} onLayout={(event)=>{editorRowY.current[`category-${index}`]=event.nativeEvent.layout.y;}} style={[s.manageRow,category.kind==='award'&&s.manageAwardRow,editingName===`category-${category.id}`&&s.manageRowEditing]}>
      <Text style={s.manageIndex}>{String(groupPosition+1).padStart(2,'0')}</Text>
      <View style={[s.manageCategoryName,category.kind==='award'&&s.awardEditorContent]}><TextInput multiline scrollEnabled={false} autoFocus={!category.name} placeholder={category.kind==='award'?'Award name':'Category name'} placeholderTextColor={muted} value={category.name} onChangeText={(name)=>setCategories(old=>old.map((entry,i)=>i===index?{...entry,name}:entry))} onFocus={()=>{setEditingName(`category-${category.id}`);revealEditorRow(`category-${index}`);}} onBlur={()=>setEditingName(null)} style={[s.manageInput,s.categoryNameInput,editingName===`category-${category.id}`&&s.manageInputExpanded]}/></View>
      {editingName!==`category-${category.id}`&&<View style={s.orderControls}><Pressable disabled={groupPosition===0} onPress={()=>moveCategory(index,-1)} style={[s.orderButton,groupPosition===0&&s.orderDisabled]}><Text style={s.orderText}>↑</Text></Pressable><Pressable disabled={groupPosition===groupIndices.length-1} onPress={()=>moveCategory(index,1)} style={[s.orderButton,groupPosition===groupIndices.length-1&&s.orderDisabled]}><Text style={s.orderText}>↓</Text></Pressable></View>}
      {editingName!==`category-${category.id}`&&groupIndices.length>0&&<Pressable onPress={()=>removeCategory(index)} style={s.deleteButton}><Text style={s.deleteText}>×</Text></Pressable>}
    </View>;
  };

  if (loadingEvent) return <SafeAreaView style={[s.safe, { backgroundColor: '#FAF9F6' }]} edges={['top']}><ActivityIndicator color={gold} style={{ marginTop: 60 }} /></SafeAreaView>;
  if (!event) return <SafeAreaView style={[s.safe, { backgroundColor: '#FAF9F6' }]} edges={['top']}><View style={{ padding: 24 }}><Text style={s.sectionTitle}>Event unavailable</Text><Text style={s.foot}>{error || 'This event could not be found.'}</Text><Pressable onPress={goBackToEvents} style={s.historyButton}><Text style={s.historyButtonText}>BACK TO EVENTS</Text></Pressable></View></SafeAreaView>;

  return <SafeAreaView style={[s.safe,{backgroundColor:'#FAF9F6'}]} edges={['top']}><ScrollView contentContainerStyle={[s.page,{backgroundColor:'#FAF9F6'}]} showsVerticalScrollIndicator={false}>
    <View style={s.top}><Pressable onPress={goBackToEvents} style={s.backButton}><Text style={s.backText}>‹ EVENTS</Text></Pressable><View><Text style={s.brand}>Peanut<Text style={{ color: gold }}> Gallery</Text></Text></View><View ref={shareAnchor} collapsable={false}><Pressable accessibilityRole="button" accessibilityLabel="Share event" accessibilityState={{ expanded: shareOpen }} onPress={openShareMenu} style={s.shareButton}><Text style={s.shareButtonText}>SHARE</Text></Pressable></View></View>
    <View style={[s.hero,{backgroundColor:'#151515',borderColor:gold}]}><View style={s.heroCopy}><Text style={[s.eyebrow,{color:gold}]}>{event.status} · UNOFFICIAL SCORECARD</Text><Text style={s.heroTitle}>{event.name}</Text><Text style={s.heroSub}>{formatEventDateTime(event.subtitle)}{'\n'}{event.venue}</Text><View style={s.eventRoleBadge}><Text style={s.eventRoleName}>{judgeTitle === 'Peanut Gallery' ? 'You are in the Peanut Gallery' : judgeTitle ? `You are an ${judgeTitle}` : roleError ? 'Role unavailable' : 'Loading role…'}</Text></View></View></View>
    <View style={[s.sheetTop,compactScorecardHeader&&s.sheetTopCompact]}><View><Text style={s.kicker}>SCOREBOOK · SHEET 1</Text><Text style={s.sectionTitle}>Live judging ledger</Text></View>{(!user || user.is_anonymous || canEdit || event.ownerId === user.id) && <Pressable style={[s.addCategoryButton,{backgroundColor:gold,borderColor:gold}]} onPress={()=>user && !user.is_anonymous ? setManageOpen(true) : showAccountPrompt()}><Text style={s.addCategoryText}>EDIT SCORECARD</Text></Pressable>}</View>

    <View onLayout={event => setLedgerWidth(event.nativeEvent.layout.width)}><ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={s.sheetScroll}><View style={s.sheetTable}>
      <View style={s.sheetRow}><View style={[s.sheetCell,s.cornerCell,{backgroundColor:gold}]}><Text style={s.cornerText}>#</Text></View><View style={[s.sheetCell,s.categoryHeader,{backgroundColor:'#F5EEDC'}]}><Text style={s.headerText}>CATEGORY</Text></View>{contestants.map((person,i)=><Pressable key={person.number} onPress={()=>{setActive(i);setSaved(false);}} style={[s.sheetCell,s.contestantHeader,{width:contestantColumnWidth},i===active&&s.selectedHeader,i===active&&{backgroundColor:'#F5EEDC',borderBottomColor:'#D8CCAC'}]}><Text style={s.headerNumber}>{person.number}</Text><Text numberOfLines={1} style={s.headerName}>{person.name}</Text></Pressable>)}</View>
      {categories.filter((item)=>item.kind==='score').map((item,visibleRow)=>{const row=categories.indexOf(item);return <View style={s.sheetRow} key={item.id}>
        <View style={[s.sheetCell,s.rowNumber,{backgroundColor:gold}]}><Text style={s.rowNumText}>{visibleRow+1}</Text></View>
        <View style={[s.sheetCell,s.categoryCell,row===activeCategory&&s.selectedCategory,row===activeCategory&&{backgroundColor:'#F5EEDC'}]}><Pressable onPress={()=>setActiveCategory(row)} style={{flex:1}}><Text numberOfLines={2} style={s.rowTitle}>{item.name}</Text></Pressable></View>
        {contestants.map((person,col)=>{const val=draftScoreFor(item,person.number);const selected=col===active&&row===activeCategory;return <Pressable key={person.number} onPress={()=>{setActive(col);setActiveCategory(row);setSaved(false);}} style={[s.sheetCell,s.scoreCell,{width:contestantColumnWidth},selected&&s.selectedCell,selected&&{backgroundColor:'#FFFFFF',borderColor:gold,borderWidth:2,borderTopWidth:2,borderBottomWidth:2,borderLeftWidth:2,borderRightWidth:2}]}><Text style={[s.cellScore,selected&&s.selectedCellText]}>{val===0?'–':val}</Text></Pressable>})}
      </View>;})}
      <View style={s.sheetRow}><View style={[s.sheetCell,s.rowNumber,{backgroundColor:gold}]}/><View style={[s.sheetCell,s.totalLabel,{backgroundColor:'#F5EEDC'}]}><Text style={s.totalText}>TOTAL / {scoreCategories.length*10}</Text></View>{contestants.map((person,i)=><View key={person.number} style={[s.sheetCell,s.totalCell,{width:contestantColumnWidth},i===active&&s.selectedTotal,i===active&&{backgroundColor:'#F5EEDC'}]}><Text style={s.totalScore}>{draftTotalFor(person.number)}</Text></View>)}</View>
    </View></ScrollView></View>
    <View style={s.selectionLabel}><Text style={s.selectionName}>{contestant.name}</Text><Text style={s.selectionDivider}>·</Text><Text style={s.selectionCategory}>{categories[activeCategory].name}</Text></View>
    {categories[activeCategory]?.kind==='award' ? null : <View style={s.sheetControls}><Pressable accessibilityLabel="Lower score" onPress={()=>update(activeCategory,-1)} style={[s.sheetControl,{backgroundColor:gold,borderColor:gold}]}><Text style={s.controlText}>−</Text></Pressable><Text style={s.adjustValue}>{current[activeCategory] === 0 ? '–' : current[activeCategory]}<Text style={s.adjustDenominator}>/10</Text></Text><Pressable accessibilityLabel="Raise score" onPress={()=>update(activeCategory,1)} style={[s.sheetControl,s.controlPlus,{backgroundColor:gold,borderColor:gold}]}><Text style={s.controlPlusText}>+</Text></Pressable></View>}
    {categories.some((category)=>category.kind==='award')&&<View style={s.awardsSection}><View style={s.awardsHeading}><Text style={s.kicker}>SPECIAL EVENT AWARDS</Text><Text style={s.awardsSubtitle}>One winner per award</Text></View>{displayedAwards.map((award)=><View key={award.id} style={s.awardCard}><View style={s.awardTitleRow}><Text style={s.awardName}>{award.name||'Untitled award'}</Text></View><View style={s.awardContestants}>{contestants.map((person)=><Pressable key={person.number} onPress={()=>setWinners((old)=>({...old,[award.id]:person.number}))} style={[s.awardContestant,winners[award.id]===person.number&&s.awardContestantSelected]}><Text style={[s.awardContestantText,winners[award.id]===person.number&&s.awardContestantSelectedText]}>{person.name}</Text></Pressable>)}</View></View>)}</View>}
    <Pressable onPress={()=>{setSubmitOpen(true); if (user && !user.is_anonymous) void loadEventRole(eventId, user.id).then(setJudgeTitle).catch(()=>undefined);}} style={[s.primary,{backgroundColor:gold,borderColor:gold}]}><Text style={s.primaryText}>{existingNameBallot?'RESUBMIT BALLOT':saved ? 'SCORE IN THE BOOKS ✓' : 'SUBMIT BALLOT'}</Text></Pressable>
    {Boolean(error) && <Text accessibilityRole="alert" style={{ color: '#9C3535', fontSize: 11, marginTop: 10 }}>{error}</Text>}
    {showStarted && <View style={s.toast}><Text style={s.toastText}>Your ballot is in the shared event record. The panel totals are updating live.</Text></View>}
    <Pressable disabled={ballots.length===0} onPress={()=>setHistoryOpen(true)} style={[s.historyButton,ballots.length===0&&s.historyDisabled]}><Text style={s.historyButtonText}>VIEW SUBMITTED BALLOTS · {ballots.length}</Text></Pressable>
    <View style={s.leaderHeader}><View><Text style={s.kicker}>SOME PEOPLE HAVE SPOKEN</Text><Text style={s.sectionTitle}>Totally official leaderboard</Text></View><Text style={s.star}>✷</Text></View>
    <View style={s.board}><View style={{height:34,flexDirection:'row',alignItems:'center',gap:10,paddingHorizontal:13,borderBottomWidth:1,borderColor:'#D8CCAC',backgroundColor:'#FFFDF9'}}><Text style={{width:34,fontSize:8,fontWeight:'900',letterSpacing:.7,color:muted,textAlign:'center'}}>RANK</Text><Text style={{flex:1,fontSize:8,fontWeight:'900',letterSpacing:.7,color:muted}}>CONTESTANT</Text><Text style={{fontSize:8,fontWeight:'900',letterSpacing:.6,color:'#8B6A1E',textAlign:'right'}}>PTS / {maximumPossiblePoints}</Text></View>{leaderboard.map((p,i)=><View style={[s.rankRow,i===0&&s.firstRankRow,i===1&&s.secondRankRow,i===2&&s.thirdRankRow]} key={p.number}><Text numberOfLines={1} style={[s.rank,i===0&&s.firstPlace,i===1&&s.podiumPlace,i===2&&s.podiumPlace]}>#{i+1}</Text><Text style={[s.rankName,i===0&&s.firstRankName,i===1&&s.secondRankName]}>{p.name}</Text><Text style={[s.rankScore,i===0&&s.firstRankScore,i===1&&s.secondRankScore]}>{p.score}<Text style={s.scoreOf}> pts</Text></Text></View>)}</View>
    {displayedAwards.length>0&&<View style={s.winnersSummary}><Text style={s.kicker}>AWARD WINNERS · PANEL PICKS</Text>{displayedAwards.map((award) => {
      const { names, votes } = popularAwardWinner(award.id);
      return <View key={award.id} style={s.awardCard}>
        <View style={s.awardTitleRow}><Text style={s.awardName}>{award.name || 'Untitled award'}</Text></View>
        <View style={[s.awardResultRow, votes > 0 && s.awardResultHighlighted]}>
          <Text style={s.awardResultName}>{names.length ? `${names.length > 1 ? 'Tie · ' : ''}${names.join(' · ')}` : 'No picks yet'}</Text>
          {votes > 0 && <Text style={[s.rankScore,s.firstRankScore]}>{votes}<Text style={s.scoreOf}> {votes === 1 ? 'vote' : 'votes'}</Text></Text>}
        </View>
      </View>;
    })}</View>}
    <Text style={s.foot}>*Scores are vibes-based and legally meaningless.</Text>
    <Modal visible={shareOpen} transparent animationType="fade" onRequestClose={()=>{setShareOpen(false);setQrOpen(false);}}>
      {qrOpen ? <View style={s.submitBackdrop}>
        <Pressable accessibilityLabel="Close QR code" style={StyleSheet.absoluteFill} onPress={()=>{setShareOpen(false);setQrOpen(false);}} />
        <View style={[s.submitCard,{alignItems:'center',gap:12}]}>
          <Text style={s.submitTitle}>Scan event QR code</Text>
          <View style={{backgroundColor:'#FFFFFF',padding:8}}><QRCode value={eventLink} size={210} quietZone={12} color="#151515" backgroundColor="#FFFFFF" /></View>
          <Text style={s.foot}>Scan to open this event scorecard.</Text>
          <Pressable style={s.submitCancel} onPress={()=>{setShareOpen(false);setQrOpen(false);}}><Text style={s.submitCancelText}>CLOSE</Text></Pressable>
        </View>
      </View> : <View style={{flex:1}}>
        <Pressable accessibilityLabel="Close share menu" style={StyleSheet.absoluteFill} onPress={()=>setShareOpen(false)} />
        <View style={[shareMenuStyles.menu, sharePosition]}>
          <Pressable accessibilityRole="button" style={shareMenuStyles.item} onPress={()=>void copyEventLink()}><Text style={shareMenuStyles.text}>Copy link</Text></Pressable>
          <Pressable accessibilityRole="button" style={[shareMenuStyles.item,shareMenuStyles.last]} onPress={()=>setQrOpen(true)}><Text style={shareMenuStyles.text}>Show QR code</Text></Pressable>
        </View>
      </View>}
    </Modal>
    <Modal visible={manageOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={()=>setManageOpen(false)}>
      <SafeAreaView style={s.modalSafe}><KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}><ScrollView ref={editorScrollRef} automaticallyAdjustKeyboardInsets contentContainerStyle={s.modalPage} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
        <View style={s.modalHeader}><View><Text style={s.kicker}>EVENT SETUP</Text><Text style={s.sectionTitle}>Edit scorecard</Text></View><Pressable disabled={savingScorecard} onPress={()=>void saveScorecard()} style={s.modalDone}>{savingScorecard?<ActivityIndicator color={ink}/>:<Text style={s.modalDoneText}>SAVE</Text>}</Pressable></View>
        <View style={s.modalSectionRow}><Text style={s.modalSection}>CATEGORIES</Text><Pressable accessibilityLabel="Add category" onPress={()=>addCategory('score')} style={s.modalAdd}><Text style={s.modalAddText}>＋</Text></Pressable></View>
        {categories.filter((category)=>category.kind==='score').map((category)=>renderCategoryRow(category,categories.indexOf(category)))}
        <View style={s.modalSectionRow}><Text style={s.modalSection}>AWARDS</Text><Pressable accessibilityLabel="Add award" onPress={()=>addCategory('award')} style={s.modalAdd}><Text style={s.modalAddText}>＋</Text></Pressable></View>
        {categories.filter((category)=>category.kind==='award').map((category)=>renderCategoryRow(category,categories.indexOf(category)))}
        <View style={s.modalSectionRow}><Text style={s.modalSection}>CONTESTANTS</Text><Pressable accessibilityLabel="Add contestant" onPress={addContestant} style={s.modalAdd}><Text style={s.modalAddText}>＋</Text></Pressable></View>
        {contestants.map((person,index)=><View key={person.number} onLayout={(event)=>{editorRowY.current[`contestant-${index}`]=event.nativeEvent.layout.y;}} style={[s.manageRow,editingName===`contestant-${person.number}`&&s.manageRowEditing]}><Text style={s.manageIndex}>{person.number}</Text><TextInput multiline scrollEnabled={false} autoFocus={!person.name} placeholder="Contestant name" placeholderTextColor={muted} value={person.name} onChangeText={(name)=>setContestants(old=>old.map((entry,i)=>i===index?{...entry,name}:entry))} onFocus={()=>{setEditingName(`contestant-${person.number}`);revealEditorRow(`contestant-${index}`);}} onBlur={()=>setEditingName(null)} style={[s.manageInput,editingName===`contestant-${person.number}`&&s.manageInputExpanded]}/>{editingName!==`contestant-${person.number}`&&<View style={s.orderControls}><Pressable disabled={index===0} onPress={()=>moveContestant(index,-1)} style={[s.orderButton,index===0&&s.orderDisabled]}><Text style={s.orderText}>↑</Text></Pressable><Pressable disabled={index===contestants.length-1} onPress={()=>moveContestant(index,1)} style={[s.orderButton,index===contestants.length-1&&s.orderDisabled]}><Text style={s.orderText}>↓</Text></Pressable></View>}{editingName!==`contestant-${person.number}`&&contestants.length>1&&<Pressable onPress={()=>removeContestant(index)} style={s.deleteButton}><Text style={s.deleteText}>×</Text></Pressable>}</View>)}
      </ScrollView></KeyboardAvoidingView></SafeAreaView>
    </Modal>
    <Modal visible={submitOpen} animationType="slide" transparent presentationStyle="overFullScreen" onRequestClose={()=>setSubmitOpen(false)}>
      <View style={s.submitBackdrop}><View style={s.submitCard}><Text style={s.kicker}>{existingNameBallot?'RESUBMITTING BALLOT FOR':'SUBMITTING BALLOT FOR'}</Text><Text style={s.submitTitle}>{event.name}</Text><Text style={{fontSize:12,lineHeight:18,color:ink,marginTop:14}}>Ballot submissions are final. Are you sure? Submitting again under this name will replace the previous ballot.</Text><Text style={[s.kicker,{marginTop:16}]}>BALLOT NAME</Text><Text style={{fontSize:15,color:ink,marginTop:4}}>{judgeName || 'Loading profile…'} · {user?.is_anonymous ? 'Peanut Gallery' : judgeTitle ?? (roleError ? 'Role unavailable' : 'Loading role…')}</Text>{Boolean(error)&&<Text accessibilityRole="alert" style={{color:'#9C3535',fontSize:11,marginTop:8}}>{error}</Text>}<View style={s.submitActions}><Pressable onPress={()=>setSubmitOpen(false)} style={s.submitCancel}><Text style={s.submitCancelText}>CANCEL</Text></Pressable><Pressable disabled={submitting||(!user?.is_anonymous&&!judgeName.trim())} onPress={()=>void submitBallot()} style={[s.submitConfirm,(submitting||(!user?.is_anonymous&&!judgeName.trim()))&&{opacity:.6}]}>{submitting?<ActivityIndicator color={ink}/>:<Text style={s.submitConfirmText}>{existingNameBallot?'CONFIRM RESUBMIT':'CONFIRM BALLOT'}</Text>}</Pressable></View></View></View>
    </Modal>
    <Modal visible={historyOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={()=>setHistoryOpen(false)}>
      <SafeAreaView style={s.modalSafe}><ScrollView contentContainerStyle={s.modalPage}>
        <View style={s.modalHeader}><View><Text style={s.kicker}>BALLOT ARCHIVE</Text><Text style={s.sectionTitle}>Submitted ballots</Text></View><Pressable onPress={()=>setHistoryOpen(false)} style={s.modalDone}><Text style={s.modalDoneText}>DONE</Text></Pressable></View>
        {ballots.length===0?<Text style={s.emptyHistory}>No ballots submitted yet.</Text>:ballots.map((ballot)=>{const totals=ballot.contestants.map((person)=>({person,total:(ballot.scores[person.number]??[]).reduce((sum,value)=>sum+value,0)})).sort((a,b)=>b.total-a.total);const expanded=expandedBallot===ballot.id;const scoreCategories=ballot.categories.filter((category)=>category.kind==='score');return <View key={ballot.id} style={s.historyCard}><Pressable accessibilityRole="button" accessibilityState={{expanded}} onPress={()=>setExpandedBallot(expanded?null:ballot.id)} style={s.historyCardHeader}><View style={{flex:1}}><Text style={s.historyDate}>{event.name}</Text><Text style={s.historySummary}>{new Date(ballot.submittedAt).toLocaleString()} · {ballot.submittedBy||'Anonymous judge'}{ballot.submittedTitle ? ` · ${ballot.submittedTitle}` : ''}</Text></View><Text style={s.historyChevron}>{expanded?'↑':'↓'}</Text></Pressable>{expanded&&<View style={s.historyDetails}><Text style={s.historySubhead}>SCORECARD</Text><ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={s.archiveTableWrap}><View style={s.archiveTable}><View style={s.archiveTableRow}><Text style={[s.archiveTableName,s.archiveTableHeader]}>CATEGORY</Text>{ballot.contestants.map((person)=><Text key={person.number} numberOfLines={2} style={[s.archiveTableCell,s.archiveTableHeader]}>{person.name}</Text>)}</View>{scoreCategories.map((category)=><View key={category.id} style={s.archiveTableRow}><Text numberOfLines={2} style={s.archiveTableName}>{category.name}</Text>{ballot.contestants.map((person)=><Text key={person.number} style={s.archiveTableCell}>{(ballot.scores[person.number]??[])[ballot.categories.indexOf(category)]||'–'}</Text>)}</View>)}</View></ScrollView><Text style={s.historySubhead}>AWARDS</Text>{ballot.categories.filter((category)=>category.kind==='award').map((award)=><View key={award.id} style={s.historyPerson}><Text style={s.historyPersonName}>{award.name}</Text><Text style={s.historyPersonScore}>{personNameForWinner(ballot,award.id)}</Text></View>)}<Text style={s.historySubhead}>LEADERBOARD</Text>{totals.map(({person,total},index)=><View key={person.number} style={s.historyPerson}><Text style={s.historyPersonName}>#{index+1} {person.name}</Text><Text style={s.historyPersonScore}>{total} pts</Text></View>)}</View>}</View>})}
      </ScrollView></SafeAreaView>
    </Modal>
  </ScrollView>
    {shareCopied && <View pointerEvents="none" style={s.shareToast}><Text accessibilityRole="alert" style={s.shareToastText}>Event link copied</Text></View>}
  </SafeAreaView>;
}
const s=StyleSheet.create({eventRoleBadge:{alignSelf:'flex-start',flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:8,marginTop:12,borderWidth:1,borderColor:'#806B36',borderRadius:5,paddingHorizontal:9,paddingVertical:5},eventRoleLabel:{fontSize:8,fontWeight:'900',letterSpacing:1,color:gold},eventRoleName:{fontSize:12,fontWeight:'700',color:'#FFFFFF'},shareToast:{position:'absolute',bottom:22,alignSelf:'center',backgroundColor:ink,borderColor:gold,borderWidth:1,borderRadius:8,paddingHorizontal:18,paddingVertical:10},shareToastText:{color:'#FFFFFF',fontSize:13,fontWeight:'700'},awardResultHighlighted:{backgroundColor:'#F5EEDC',borderRadius:5,paddingHorizontal:10,paddingVertical:8},awardResultRow:{flexDirection:'row',alignItems:'baseline',justifyContent:'space-between',gap:12,marginTop:6},awardResultName:{flex:1,fontSize:15,fontWeight:'700',color:ink,textAlign:'left'},safe:{flex:1,backgroundColor:paper},page:{paddingHorizontal:22,paddingBottom:100,maxWidth:600,alignSelf:'center',width:'100%'},top:{height:68,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},backButton:{paddingVertical:8,paddingRight:8},backText:{fontSize:9,fontWeight:'900',letterSpacing:.6,color:gold},kicker:{fontSize:9,fontWeight:'800',letterSpacing:1.4,color:muted},brand:{fontFamily:'Georgia',fontSize:24,fontWeight:'900',color:'#151515'},live:{flexDirection:'row',alignItems:'center',gap:6,borderWidth:1,borderColor:'#E8D9D0',paddingVertical:7,paddingHorizontal:10,borderRadius:30},dot:{width:7,height:7,borderRadius:4,backgroundColor:'#C6A24A'},liveText:{fontSize:9,fontWeight:'800',letterSpacing:1,color:ink},topRightActions:{flexDirection:'row',alignItems:'center',gap:6},shareButton:{height:28,justifyContent:'center',paddingHorizontal:8,borderWidth:1,borderColor:gold,borderRadius:4,backgroundColor:'#FFFFFF'},shareButtonText:{fontSize:8,fontWeight:'900',letterSpacing:.6,color:ink},hero:{backgroundColor:'#151515',borderRadius:10,paddingHorizontal:13,paddingVertical:13,overflow:'hidden',justifyContent:'center',marginTop:6,marginBottom:12,borderWidth:1,borderColor:gold,shadowColor:'#20201E',shadowOffset:{width:0,height:2},shadowOpacity:0.08,shadowRadius:4,elevation:1},heroCopy:{zIndex:2,width:'100%'},eyebrow:{fontSize:8,fontWeight:'800',letterSpacing:1.3,color:'#8B6A1E'},heroTitle:{flexShrink:1,width:'100%',fontFamily:'Georgia',fontSize:20,lineHeight:22,fontWeight:'700',color:'#FFFFFF',marginTop:2},heroSub:{fontSize:9,lineHeight:12,color:'#E8E4DA',marginTop:2},heroEmoji:{position:'absolute',fontSize:74,right:16,bottom:16,transform:[{rotate:'8deg'}]},confetti:{position:'absolute',right:100,top:12},pickerRow:{gap:8,paddingBottom:12},personChip:{flexDirection:'row',alignItems:'center',gap:7,padding:8,paddingRight:12,borderRadius:5,backgroundColor:'#FFFCF3',borderWidth:2,borderColor:'#28231E'},personChipActive:{borderColor:'#C6A24A',backgroundColor:'#FFE5D9',transform:[{rotate:'-1deg'}]},personDot:{width:29,height:29,borderRadius:10,alignItems:'center',justifyContent:'center'},personLabel:{fontSize:10,fontWeight:'700',color:muted},personLabelActive:{color:ink},check:{fontSize:10,fontWeight:'800',color:ink},activePerson:{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:9,paddingHorizontal:2},activeEmoji:{fontSize:30,width:48,height:48,textAlign:'center',textAlignVertical:'center'},categoryGrid:{flexDirection:'row',flexWrap:'wrap',gap:8},categoryChip:{width:'48%',minHeight:60,borderRadius:5,backgroundColor:'#FFFCF3',borderWidth:2,borderColor:'#28231E',padding:9,flexDirection:'row',alignItems:'center',gap:8},categoryChipActive:{backgroundColor:'#F5EEDC',borderColor:'#C6A24A',transform:[{rotate:'0.7deg'}]},categoryIcon:{fontSize:19},categoryLabel:{flex:1,fontSize:10,fontWeight:'700',color:muted},categoryLabelActive:{color:ink},scoreCard:{marginTop:12,backgroundColor:'#FFFCF3',borderRadius:4,padding:15,borderWidth:3,borderColor:'#28231E',transform:[{rotate:'0.3deg'}],shadowColor:'#28231E',shadowOffset:{width:3,height:4},shadowOpacity:0.18,shadowRadius:0,elevation:3},categoryCardHead:{flexDirection:'row',alignItems:'center',gap:10},bigCategoryIcon:{fontSize:27},categoryCardTitle:{fontFamily:'Georgia',fontSize:15,fontWeight:'700',color:ink},categoryScore:{fontSize:18,fontWeight:'800',color:ink},scoreControls:{flexDirection:'row',justifyContent:'center',alignItems:'center',gap:26,marginTop:15},largeStep:{width:48,height:48,borderRadius:7,backgroundColor:'#FFE58A',borderWidth:2,borderColor:'#28231E',alignItems:'center',justifyContent:'center'},largeStepText:{fontSize:26,color:ink},largeValue:{fontSize:34,fontWeight:'800',color:ink,minWidth:48,textAlign:'center',includeFontPadding:false},scorePrompt:{fontSize:9,color:muted,textAlign:'center',marginTop:11},modalSafe:{flex:1,backgroundColor:'#FAF9F6'},modalPage:{padding:22,paddingBottom:40},modalHeader:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:10},modalDone:{backgroundColor:gold,paddingHorizontal:16,paddingVertical:10,borderRadius:7},modalDoneText:{fontSize:10,fontWeight:'900',color:ink,letterSpacing:1},modalSectionRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:18,marginBottom:8},modalSection:{fontSize:9,fontWeight:'900',letterSpacing:1.3,color:muted},modalAdd:{width:32,height:32,alignItems:'center',justifyContent:'center',backgroundColor:gold,borderRadius:6},modalAddText:{fontSize:20,fontWeight:'700',color:'#151515'},modalAddGroup:{flexDirection:'row',alignItems:'center',gap:6},modalAwardAdd:{width:72},modalAwardText:{fontSize:8,fontWeight:'900',color:'#151515'},manageCategoryName:{flex:1,justifyContent:'center'},categoryNameInput:{flex:0,minHeight:20,paddingVertical:0},winnerCell:{backgroundColor:'#F5EEDC'},winnerText:{fontSize:8,fontWeight:'900',color:'#8B6A1E'},winnersSummary:{marginTop:20,backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#D8CCAC',borderRadius:7,padding:12},winnerSummaryRow:{minHeight:38,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:1,borderColor:'#F1EBE4',gap:12},winnerSummaryAward:{fontSize:10,color:muted,flex:1},winnerSummaryName:{fontSize:11,fontWeight:'900',color:ink,textAlign:'right'},submitBackdrop:{flex:1,backgroundColor:'#0008',justifyContent:'center',padding:22},submitCard:{backgroundColor:'#FFFFFF',borderRadius:10,borderWidth:1,borderColor:gold,padding:18},submitTitle:{fontFamily:'Georgia',fontSize:19,fontWeight:'700',color:ink,marginTop:5},submitNameInput:{height:46,marginTop:16,borderWidth:1,borderColor:'#D8CCAC',borderRadius:6,paddingHorizontal:11,fontSize:14,color:ink},submitActions:{flexDirection:'row',justifyContent:'flex-end',gap:8,marginTop:14},submitCancel:{height:40,justifyContent:'center',paddingHorizontal:12},submitCancelText:{fontSize:9,fontWeight:'900',color:muted},submitConfirm:{height:40,justifyContent:'center',paddingHorizontal:14,backgroundColor:gold,borderRadius:5},submitConfirmText:{fontSize:9,fontWeight:'900',color:ink},historyButton:{height:42,marginTop:8,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:gold,borderRadius:6,backgroundColor:'#FFFFFF'},historyDisabled:{opacity:.45},historyButtonText:{fontSize:9,fontWeight:'900',letterSpacing:.8,color:ink},emptyHistory:{fontSize:12,color:muted,textAlign:'center',paddingVertical:30},historyCard:{backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#D8CCAC',borderRadius:7,marginTop:9,overflow:'hidden'},historyCardHeader:{minHeight:58,flexDirection:'row',alignItems:'center',paddingHorizontal:12},historyDate:{fontSize:11,fontWeight:'800',color:ink},historySummary:{fontSize:9,color:muted,marginTop:4},historyChevron:{fontSize:18,fontWeight:'700',color:'#8B6A1E',paddingHorizontal:6},historyDetails:{borderTopWidth:1,borderColor:'#EEE7DE',paddingHorizontal:12,paddingBottom:8},historySubhead:{fontSize:8,fontWeight:'900',letterSpacing:1,color:'#8B6A1E',marginTop:12,marginBottom:4},historyPerson:{minHeight:36,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:1,borderColor:'#F1EBE4'},historyPersonName:{fontSize:10,color:ink},historyPersonScore:{fontSize:10,fontWeight:'800',color:'#8B6A1E'},archiveTableWrap:{paddingBottom:2},archiveTable:{borderTopWidth:1,borderLeftWidth:1,borderColor:'#D8CCAC',backgroundColor:'#FFFFFF'},archiveTableRow:{flexDirection:'row'},archiveTableName:{width:130,minHeight:40,paddingHorizontal:7,paddingVertical:5,borderRightWidth:1,borderBottomWidth:1,borderColor:'#EEE7DE',fontSize:9,color:ink,textAlignVertical:'center'},archiveTableCell:{width:78,minHeight:40,paddingHorizontal:4,paddingVertical:5,borderRightWidth:1,borderBottomWidth:1,borderColor:'#EEE7DE',fontSize:9,color:ink,textAlign:'center',textAlignVertical:'center'},archiveTableHeader:{backgroundColor:'#F5EEDC',fontSize:8,fontWeight:'900',color:ink},historyCategoryName:{fontSize:9,fontWeight:'800',color:ink,marginBottom:3},historyCategoryScores:{fontSize:8,color:muted,lineHeight:13},awardsSection:{marginTop:22},awardsHeading:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:9},awardsSubtitle:{fontSize:9,color:muted},awardCard:{backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#D8CCAC',borderRadius:7,padding:12,marginBottom:8},awardTitleRow:{marginBottom:9},awardName:{fontFamily:'Georgia',fontSize:15,fontWeight:'700',color:ink},awardWinner:{fontSize:9,color:'#8B6A1E',marginTop:4,fontWeight:'700'},awardContestants:{flexDirection:'row',flexWrap:'wrap',gap:6},awardContestant:{paddingHorizontal:9,paddingVertical:7,borderRadius:5,borderWidth:1,borderColor:'#D8CCAC',backgroundColor:'#FAF9F6'},awardContestantSelected:{backgroundColor:gold,borderColor:gold},awardContestantText:{fontSize:9,fontWeight:'700',color:ink},awardContestantSelectedText:{color:'#151515'},manageRow:{minHeight:48,flexDirection:'row',alignItems:'center',gap:10,backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#D8CCAC',borderRadius:6,paddingHorizontal:10,marginBottom:6},manageRowEditing:{alignItems:'flex-start',paddingVertical:8},manageAwardRow:{alignItems:'flex-start',paddingVertical:8},awardEditorContent:{justifyContent:'flex-start',gap:5},manageInputExpanded:{minHeight:42,textAlignVertical:'top',paddingVertical:4},newManageRow:{backgroundColor:'#151515',borderColor:'#151515'},newManageInput:{color:'#FFFFFF'},manageIndex:{width:25,fontSize:10,fontWeight:'900',color:'#8B6A1E'},orderControls:{flexDirection:'row',gap:3},orderButton:{width:25,height:28,alignItems:'center',justifyContent:'center',backgroundColor:'#F5EEDC',borderRadius:4},orderDisabled:{opacity:0.35},orderText:{fontSize:13,fontWeight:'900',color:ink},deleteButton:{width:25,height:28,alignItems:'center',justifyContent:'center',backgroundColor:'#F4E7E5',borderRadius:4},deleteText:{fontSize:18,color:'#7B2929'},manageInput:{flex:1,fontSize:13,color:ink},addRow:{flexDirection:'row',gap:7,marginTop:4},addInput:{flex:1,height:42,backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#D8CCAC',borderRadius:6,paddingHorizontal:10,color:ink},addAction:{height:42,paddingHorizontal:15,backgroundColor:gold,borderRadius:6,alignItems:'center',justifyContent:'center'},addActionText:{fontSize:10,fontWeight:'900',color:ink},addCategoryButton:{backgroundColor:'#F5EEDC',paddingVertical:8,paddingHorizontal:10,borderRadius:4,borderWidth:1,borderColor:gold},addCategoryText:{fontSize:9,fontWeight:'900',color:'#151515',letterSpacing:.5},categoryEditor:{flexDirection:'row',gap:7,alignItems:'center',backgroundColor:'#FFFFFF',padding:8,borderWidth:1,borderColor:gold,marginBottom:8},categoryInput:{flex:1,height:34,fontSize:12,color:ink,paddingHorizontal:8,borderWidth:1,borderColor:'#D8CCAC',backgroundColor:'#FAFCFA'},editorSave:{backgroundColor:'#F5EEDC',height:34,paddingHorizontal:10,justifyContent:'center',borderWidth:1,borderColor:gold},editorSaveText:{fontSize:9,fontWeight:'900',color:gold},editorCancel:{width:28,height:34,alignItems:'center',justifyContent:'center'},editorCancelText:{fontSize:21,color:muted},editGlyph:{fontSize:14,color:'#8B6A1E',paddingHorizontal:4},inlineEditor:{flex:1,flexDirection:'row',alignItems:'center',gap:3},inlineInput:{flex:1,minWidth:30,fontSize:9,fontWeight:'700',color:ink,paddingVertical:3,paddingHorizontal:4,backgroundColor:'#FFFFFF',borderWidth:1,borderColor:gold},inlineSave:{width:22,height:25,alignItems:'center',justifyContent:'center',backgroundColor:gold,borderRadius:3},inlineSaveText:{fontSize:12,fontWeight:'900',color:ink},inlineCancel:{width:18,height:25,alignItems:'center',justifyContent:'center'},inlineCancelText:{fontSize:16,color:ink},sheetTop:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:7,marginBottom:12},sheetTopCompact:{flexDirection:'column',alignItems:'flex-start',gap:8},sheetBadge:{backgroundColor:'#F5EEDC',paddingVertical:6,paddingHorizontal:9,borderRadius:4,borderWidth:1,borderColor:'#C6A24A'},sheetBadgeText:{fontSize:8,fontWeight:'800',letterSpacing:1,color:'#8B6A1E'},formulaBar:{height:36,flexDirection:'row',alignItems:'center',backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#C8D0C8',marginBottom:8},cellRef:{width:47,height:'100%',alignItems:'center',justifyContent:'center',backgroundColor:'#F5EEDC',borderRightWidth:1,borderColor:'#C8D0C8'},cellRefText:{fontSize:10,fontWeight:'800',color:'#8B6A1E'},formulaFx:{paddingHorizontal:10},fxText:{fontSize:12,fontStyle:'italic',fontWeight:'800',color:muted},formulaValue:{fontSize:10,color:ink,flex:1},sheetScroll:{paddingBottom:4},sheetTable:{borderTopWidth:1,borderLeftWidth:1,borderColor:'#D8CCAC',backgroundColor:'#FFF',borderRadius:5,overflow:'hidden'},sheetRow:{flexDirection:'row'},sheetCell:{height:58,borderRightWidth:1,borderBottomWidth:1,borderColor:'#D8CCAC',alignItems:'center',justifyContent:'center'},cornerCell:{width:30,height:54,backgroundColor:'#F5EEDC'},cornerText:{fontSize:10,color:'#151515',fontWeight:'700'},categoryHeader:{width:130,height:54,alignItems:'flex-start',paddingHorizontal:10,backgroundColor:'#F5EEDC'},headerText:{fontSize:8,letterSpacing:.7,fontWeight:'900',color:'#151515'},contestantHeader:{width:78,height:54,backgroundColor:'#F5EEDC',gap:2},selectedHeader:{backgroundColor:'#F5EEDC',borderBottomWidth:1,borderBottomColor:'#D8CCAC'},headerEmoji:{fontSize:15},headerNumber:{fontSize:9,fontWeight:'900',color:'#8B6A1E'},headerName:{fontSize:8,fontWeight:'800',color:ink},rowNumber:{width:30,backgroundColor:'#F0F3F0'},rowNumText:{fontSize:9,color:'#151515'},categoryCell:{width:130,flexDirection:'row',justifyContent:'flex-start',gap:7,paddingHorizontal:8,backgroundColor:'#F5EEDC'},selectedCategory:{backgroundColor:'#F5EEDC'},rowEmoji:{fontSize:17},rowTitle:{fontSize:9,fontWeight:'800',color:ink},rowHint:{fontSize:8,color:muted,marginTop:3},scoreCell:{width:78,backgroundColor:'#FFFFFF'},selectedCell:{backgroundColor:'#FFFFFF',borderWidth:2,borderColor:gold},cellScore:{fontSize:16,color:ink,fontWeight:'600'},selectedCellText:{fontWeight:'900',color:ink},totalLabel:{width:130,backgroundColor:'#F5EEDC',alignItems:'flex-start',paddingHorizontal:10},totalText:{fontSize:9,fontWeight:'900',color:gold,letterSpacing:1},totalCell:{width:78,backgroundColor:'#F5EEDC'},selectedTotal:{backgroundColor:'#F5EEDC'},totalScore:{fontSize:15,fontWeight:'900',color:ink},nextCategoryRow:{width:462,height:42,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:10,backgroundColor:'#FFFFFF',borderRightWidth:1,borderBottomWidth:1,borderColor:gold},nextCategoryText:{fontSize:9,fontWeight:'900',letterSpacing:1,color:'#8B6A1E'},nextCategoryArrow:{fontSize:15,color:gold},selectionLabel:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7,marginTop:12,marginBottom:2,paddingVertical:4},selectionName:{fontSize:11,fontWeight:'900',color:ink},selectionDivider:{fontSize:12,color:gold},selectionCategory:{fontSize:11,fontWeight:'700',color:muted},selectedDot:{width:8,height:8,backgroundColor:'#D8CCAC',borderRadius:2},selectedInfoText:{fontSize:9,color:muted,flex:1},selectedInfoStrong:{fontWeight:'800',color:ink},selectedScore:{fontSize:12,fontWeight:'900',color:ink},sheetControls:{height:48,marginTop:8,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:18},sheetControl:{width:52,height:34,backgroundColor:'#F5EEDC',borderWidth:1,borderColor:'#C6A24A',alignItems:'center',justifyContent:'center',borderRadius:4},controlText:{fontSize:20,color:ink},adjustValue:{minWidth:32,textAlign:'center',fontSize:18,fontWeight:'900',color:ink},adjustDenominator:{fontSize:11,fontWeight:'700',color:muted},controlLabel:{fontSize:8,fontWeight:'800',letterSpacing:.4,color:muted,flexShrink:1,textAlign:'center'},controlPlus:{backgroundColor:'#F5EEDC',borderColor:'#C6A24A'},controlPlusText:{fontSize:20,color:'#151515'},sectionHeading:{flexDirection:'row',alignItems:'flex-end',justifyContent:'space-between',marginBottom:13},sectionTitle:{fontFamily:'Georgia',fontWeight:'900',fontStyle:'italic',fontSize:22,color:ink,marginTop:5},count:{fontSize:11,fontWeight:'700',color:muted,paddingBottom:4},contestant:{flexDirection:'row',alignItems:'center',backgroundColor:'#FFFDF9',borderRadius:17,padding:12,borderWidth:1,borderColor:'#EEE7DE',gap:12},avatar:{width:50,height:50,borderRadius:15,alignItems:'center',justifyContent:'center'},avatarText:{fontSize:27},contestantName:{fontFamily:'Georgia',fontSize:17,fontWeight:'700',color:ink},contestantSub:{fontSize:10,color:muted,marginTop:4},scoreBubble:{backgroundColor:'#F5EEDC',width:53,height:53,borderRadius:18,alignItems:'center',justifyContent:'center',flexDirection:'row'},scoreNum:{fontSize:19,fontWeight:'800',color:ink},scoreOf:{fontSize:9,color:muted},criteriaHead:{flexDirection:'row',justifyContent:'space-between',marginTop:24,marginBottom:9},scale:{fontSize:9,color:muted},criterion:{backgroundColor:'#FFFDF9',borderRadius:15,paddingHorizontal:12,paddingVertical:11,flexDirection:'row',alignItems:'center',gap:10,borderBottomWidth:1,borderColor:'#F0EAE2'},criterionEmoji:{fontSize:20,width:26,textAlign:'center'},criterionCopy:{flex:1},criterionName:{fontSize:11,fontWeight:'700',color:ink},criterionHint:{fontSize:9,color:muted,marginTop:3},stepper:{flexDirection:'row',alignItems:'center',gap:9},step:{width:27,height:27,borderRadius:9,backgroundColor:'#F3EEE7',alignItems:'center',justifyContent:'center'},stepText:{fontSize:17,color:ink},plus:{backgroundColor:'#C6A24A'},plusText:{fontSize:17,color:'#FFF'},value:{fontSize:13,fontWeight:'800',minWidth:18,textAlign:'center',color:ink,includeFontPadding:false},primary:{height:50,marginTop:12,backgroundColor:'#F5EEDC',borderRadius:8,borderWidth:1,borderColor:gold,alignItems:'center',justifyContent:'center',flexDirection:'row',shadowColor:'#20201E',shadowOffset:{width:0,height:2},shadowOpacity:0.08,shadowRadius:4,elevation:1},primaryText:{fontSize:11,color:ink,letterSpacing:1.4,fontWeight:'900'},arrow:{color:pink,fontSize:17,position:'absolute',right:16},toast:{flexDirection:'row',alignItems:'center',gap:9,backgroundColor:'#F5EEDC',padding:12,borderRadius:12,marginTop:10},toastIcon:{fontSize:17},toastText:{fontSize:10,color:'#151515',flex:1,lineHeight:15},next:{height:42,marginTop:7,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:9},nextText:{fontSize:10,fontWeight:'800',letterSpacing:1,color:muted},nextArrow:{color:muted,fontSize:17},leaderHeader:{marginTop:25,flexDirection:'row',justifyContent:'space-between',alignItems:'center'},star:{fontSize:23,color:gold},board:{backgroundColor:'#FFFFFF',borderRadius:8,marginTop:12,paddingHorizontal:0,borderWidth:1,borderColor:'#D8CCAC',overflow:'hidden'},rankRow:{height:48,flexDirection:'row',alignItems:'center',borderBottomWidth:1,borderColor:'#F1EBE4',gap:10,paddingHorizontal:13},firstRankRow:{height:66,backgroundColor:'#F5EEDC'},secondRankRow:{height:56},thirdRankRow:{height:48},firstRankName:{fontSize:15},secondRankName:{fontSize:13},firstRankScore:{fontSize:17},secondRankScore:{fontSize:15},rank:{width:34,fontSize:10,fontWeight:'800',color:'#B1A79D',textAlign:'center'},firstPlace:{fontSize:17,color:gold},podiumPlace:{fontSize:16,color:gold},miniAvatar:{width:30,height:30,borderRadius:10,alignItems:'center',justifyContent:'center'},rankName:{fontSize:11,fontWeight:'700',color:ink,flex:1},rankScore:{fontSize:13,fontWeight:'800',color:ink},foot:{fontSize:9,color:muted,marginTop:10,textAlign:'center'}});

const shareMenuStyles = StyleSheet.create({
  menu: { position: 'absolute', width: 150, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: gold, borderRadius: 6, overflow: 'hidden', shadowColor: '#000000', shadowOpacity: 0.15, shadowRadius: 5, shadowOffset: { width: 0, height: 2 }, elevation: 5 },
  item: { minHeight: 42, paddingHorizontal: 12, justifyContent: 'center', borderBottomWidth: 1, borderBottomColor: '#E8DFCB' },
  last: { borderBottomWidth: 0 },
  text: { fontSize: 13, fontWeight: '700', color: ink },
});
