import EventEditorLabel from '@/components/event-editor-label';
import { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { addEventEditor, loadEventEditors, removeEventEditor } from '@/utils/user-events';

export default function EventEditors({ eventId }: { eventId: string }) {
  const [editors, setEditors] = useState<{ id: string; username: string }[]>([]);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const refresh = async () => setEditors(await loadEventEditors(eventId));
  useEffect(() => { void refresh().catch(() => setMessage('Could not load organizers.')); }, [eventId]);
  const change = async (id?: string) => {
    setMessage('');
    try {
      if (id) await removeEventEditor(eventId, id);
      else { await addEventEditor(eventId, name); setName(''); }
      await refresh();
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Could not update organizers. Check the username.'); }
  };
  return <View style={{gap:8,marginTop:20}}>
    <EventEditorLabel>Event organizers</EventEditorLabel>
    <Text style={{fontSize:12,color:'#776E5B'}}>Add an account by username to let them organize this event, edit its scorecard, and manage official judges.</Text>
    <TextInput value={name} onChangeText={setName} placeholder="Username" autoCapitalize="none" style={{height:44,borderWidth:1,borderColor:'#D8CCAC',paddingHorizontal:10,borderRadius:5}} />
    <Pressable disabled={!name.trim()} onPress={()=>void change()}><Text style={{color:'#8B6A1E',fontWeight:'900',fontSize:9,letterSpacing:1}}>ADD ORGANIZER</Text></Pressable>
    {editors.map(editor=><View key={editor.id} style={{flexDirection:'row',justifyContent:'space-between'}}><Text>{editor.username}</Text><Pressable onPress={()=>void change(editor.id)}><Text style={{color:'#9C3535'}}>Remove</Text></Pressable></View>)}
    {Boolean(message)&&<Text accessibilityRole="alert" style={{color:'#9C3535'}}>{message}</Text>}
  </View>;
}
