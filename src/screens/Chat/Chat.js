import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import ScreenWrapper from '../../components/ScreenWrapper';
import { fp, hp, wp } from '../../helpers/Dimensions';
import { BACKARROWWHITE, BANNERSMALL } from '../../assets/Icon';
import { APIURL } from '../../helpers/Constants';
import { getAccessToken } from '../../helpers/Auth';

// Same cadence as the web chat (assets/js/chat.js)
const POLL_MSG_MS = 3000;
const MAX_MESSAGE_LEN = 2000;
const FIRST_MESSAGE = "Hi, I'm interested in this product. Could you please share more details (price, MOQ, shipping)?";
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Server sends "YYYY-MM-DD HH:MM:SS"
const parseDate = s => {
  const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!m) {
    return null;
  }
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6] || 0));
};
const pad = n => String(n).padStart(2, '0');
const fmtTime = d => (d ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : '');
const fmtDay = d => (d ? `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}` : '');
const dayKey = d => (d ? `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}` : '');

const isOk = (res, json) => res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true);

const Chat = ({ navigation, route }) => {
  const productIdParam = route?.params?.product_id ?? route?.params?.productId;
  const conversationIdParam = route?.params?.conversation_id ?? route?.params?.conversationId;

  const [conversation, setConversation] = useState(route?.params?.conversation || null);
  const [attach, setAttach] = useState(null);
  const [messages, setMessages] = useState([]);
  const [readUpto, setReadUpto] = useState(0);
  const [input, setInput] = useState('');
  const [starting, setStarting] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const listRef = useRef(null);
  const lastIdRef = useRef(0);
  const loadingRef = useRef(false);
  const timerRef = useRef(null);
  const appStateRef = useRef(AppState.currentState);
  const focusedRef = useRef(true);

  const conversationId = conversation?.conversation_id ?? null;

  const authHeaders = async () => {
    const token = await getAccessToken();
    if (!token) {
      return null;
    }
    const authValue = String(token).toLowerCase().startsWith('bearer ') ? String(token) : `Bearer ${token}`;
    return { Accept: 'application/json', Authorization: authValue };
  };

  const goLogin = useCallback(() => {
    navigation?.replace?.('Login');
  }, [navigation]);

  // Open (or create) the thread for the product's supplier, or use the passed conversation
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const headers = await authHeaders();
      if (!headers) {
        goLogin();
        return;
      }
      try {
        if (productIdParam) {
          const body = new FormData();
          body.append('product_id', String(productIdParam));
          const res = await fetch(`${APIURL}/api/v1/chat/start`, { method: 'POST', headers, body });
          const json = await res.json().catch(() => null);
          if (cancelled) {
            return;
          }
          if (res.status === 401) {
            goLogin();
            return;
          }
          if (!isOk(res, json)) {
            setError((json && json.message) || 'Unable to start chat');
            return;
          }
          setConversation(json.data.conversation);
          if (json.data.product) {
            setAttach(json.data.product);
            setInput(FIRST_MESSAGE);
          }
        } else if (conversationIdParam && !conversation) {
          setConversation({ conversation_id: Number(conversationIdParam), peer_name: route?.params?.peer_name || '' });
        }
      } catch (e) {
        if (!cancelled) {
          setError('Network error. Please try again');
        }
      } finally {
        if (!cancelled) {
          setStarting(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productIdParam, conversationIdParam]);

  const appendMessages = useCallback(list => {
    if (!list || !list.length) {
      return;
    }
    setMessages(prev => {
      const seen = new Set(prev.map(m => m.message_id));
      const fresh = list.filter(m => !seen.has(m.message_id));
      if (!fresh.length) {
        return prev;
      }
      return [...prev, ...fresh];
    });
    const maxId = list.reduce((acc, m) => Math.max(acc, Number(m.message_id) || 0), 0);
    if (maxId > lastIdRef.current) {
      lastIdRef.current = maxId;
    }
  }, []);

  const fetchMessages = useCallback(async () => {
    if (!conversationId || loadingRef.current) {
      return;
    }
    loadingRef.current = true;
    try {
      const headers = await authHeaders();
      if (!headers) {
        return;
      }
      const url = `${APIURL}/api/v1/chat/messages?conversation_id=${conversationId}&after_id=${lastIdRef.current}`;
      const res = await fetch(url, { method: 'GET', headers });
      const json = await res.json().catch(() => null);
      if (!isOk(res, json)) {
        return;
      }
      appendMessages(json.data.messages || []);
      setReadUpto(Number(json.data.read_upto) || 0);
    } catch (e) {
      // ignore; next poll retries
    } finally {
      loadingRef.current = false;
    }
  }, [conversationId, appendMessages]);

  // Polling loop: only while the screen is focused and the app is in the foreground
  const schedulePoll = useCallback(() => {
    clearTimeout(timerRef.current);
    if (!focusedRef.current || appStateRef.current !== 'active') {
      return;
    }
    timerRef.current = setTimeout(async () => {
      await fetchMessages();
      schedulePoll();
    }, POLL_MSG_MS);
  }, [fetchMessages]);

  useEffect(() => {
    if (!conversationId) {
      return undefined;
    }
    lastIdRef.current = 0;
    setMessages([]);
    fetchMessages().then(schedulePoll);
    return () => clearTimeout(timerRef.current);
  }, [conversationId, fetchMessages, schedulePoll]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', next => {
      appStateRef.current = next;
      if (next === 'active') {
        fetchMessages().then(schedulePoll);
      } else {
        clearTimeout(timerRef.current);
      }
    });
    const unFocus = navigation?.addListener?.('focus', () => {
      focusedRef.current = true;
      fetchMessages().then(schedulePoll);
    });
    const unBlur = navigation?.addListener?.('blur', () => {
      focusedRef.current = false;
      clearTimeout(timerRef.current);
    });
    return () => {
      sub.remove();
      if (typeof unFocus === 'function') {
        unFocus();
      }
      if (typeof unBlur === 'function') {
        unBlur();
      }
    };
  }, [navigation, fetchMessages, schedulePoll]);

  const send = async () => {
    if (sending || !conversationId) {
      return;
    }
    const text = input.trim();
    if (!text) {
      setError('Please type a message.');
      return;
    }
    setError('');
    setSending(true);
    try {
      const headers = await authHeaders();
      if (!headers) {
        goLogin();
        return;
      }
      const body = new FormData();
      body.append('conversation_id', String(conversationId));
      body.append('message', text);
      if (attach?.id) {
        body.append('product_id', String(attach.id));
      }
      const res = await fetch(`${APIURL}/api/v1/chat/send`, { method: 'POST', headers, body });
      const json = await res.json().catch(() => null);
      if (!isOk(res, json)) {
        setError((json && json.message) || 'Unable to send message.');
        return;
      }
      setInput('');
      setAttach(null);
      if (json.data?.message) {
        appendMessages([json.data.message]);
      }
    } catch (e) {
      setError('Network error — message not sent.');
    } finally {
      setSending(false);
    }
  };

  // Flatten messages into rows with day separators
  const rows = useMemo(() => {
    const out = [{ type: 'notice', key: 'notice' }];
    let lastDay = '';
    messages.forEach(m => {
      const d = parseDate(m.date_added);
      const dk = dayKey(d);
      if (dk && dk !== lastDay) {
        lastDay = dk;
        out.push({ type: 'day', key: `day-${dk}`, label: fmtDay(d) });
      }
      out.push({ type: 'msg', key: `m-${m.message_id}`, m, d });
    });
    if (!messages.length && !starting) {
      out.push({ type: 'hint', key: 'hint' });
    }
    return out;
  }, [messages, starting]);

  const renderProductCard = (p, label) => {
    const img = p?.image ? { uri: String(p.image) } : BANNERSMALL;
    return (
      <Pressable
        onPress={() => (p?.id ? navigation?.navigate?.('Productdesc', { product_id: p.id }) : p?.url && Linking.openURL(p.url))}
        style={({ pressed }) => [styles.productCard, pressed && styles.pressed]}>
        <Image source={img} style={styles.productImg} />
        <View style={styles.productInfo}>
          <Text style={styles.productLabel}>{label}</Text>
          <Text style={styles.productName} numberOfLines={2}>
            {String(p?.name ?? '')}
          </Text>
          <View style={styles.productMetaRow}>
            {p?.price_label ? <Text style={styles.productPrice}>{String(p.price_label)}</Text> : null}
            {p?.price_label ? <View style={styles.productDivider} /> : null}
            <Text style={styles.productMoq}>{`Min. order: ${p?.min_qty ?? 1}`}</Text>
          </View>
        </View>
      </Pressable>
    );
  };

  const renderRow = ({ item }) => {
    if (item.type === 'notice') {
      return (
        <View style={styles.notice}>
          <Text style={styles.noticeText}>Keep chats and transactions on CHERU for your protection.</Text>
        </View>
      );
    }
    if (item.type === 'hint') {
      return (
        <View style={styles.notice}>
          <Text style={styles.noticeText}>Send your first message to start the conversation with this supplier.</Text>
        </View>
      );
    }
    if (item.type === 'day') {
      return (
        <View style={styles.dayWrap}>
          <Text style={styles.dayText}>{item.label}</Text>
        </View>
      );
    }
    const m = item.m;
    const mine = m.sender_type === 'customer';
    const read = mine && Number(m.message_id) <= readUpto;
    return (
      <View style={[styles.msgRow, mine && styles.msgRowMine]}>
        <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs, m.product && styles.bubbleWide]}>
          {m.product ? renderProductCard(m.product, 'PRODUCT INQUIRY') : null}
          <Text style={[styles.msgText, mine && styles.msgTextMine]}>{String(m.message ?? '')}</Text>
          <View style={styles.metaRow}>
            <Text style={[styles.metaText, mine && styles.metaTextMine]}>{fmtTime(item.d)}</Text>
            {mine ? <Text style={[styles.tick, read && styles.tickRead]}>{read ? '✓✓' : '✓'}</Text> : null}
          </View>
        </View>
      </View>
    );
  };

  return (
    <ScreenWrapper topColor="#3F2E93" bottomColor="#FFFFFF" barStyle="light-content" backgroundColor="#F5F6FA">
      <View style={styles.header}>
        <Pressable onPress={() => navigation?.goBack?.()} hitSlop={10} style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}>
          <Image source={BACKARROWWHITE} style={styles.backIcon} />
        </Pressable>
        <View style={styles.headerTitleWrap}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {conversation?.peer_name || 'Chat with Supplier'}
          </Text>
          {conversation?.peer_sub ? (
            <Text style={styles.headerSub} numberOfLines={1}>
              {String(conversation.peer_sub)}
            </Text>
          ) : null}
        </View>
      </View>

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {starting ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color="#443297" />
          </View>
        ) : !conversationId ? (
          <View style={styles.center}>
            <Text style={styles.errorBig}>{error || 'Conversation not found'}</Text>
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={rows}
            keyExtractor={it => it.key}
            renderItem={renderRow}
            contentContainerStyle={styles.listContent}
            onContentSizeChange={() => listRef.current?.scrollToEnd?.({ animated: true })}
            keyboardShouldPersistTaps="handled"
          />
        )}

        {conversationId ? (
          <View style={styles.compose}>
            {attach ? (
              <View style={styles.attachWrap}>
                <View style={styles.flex}>{renderProductCard(attach, 'PRODUCT')}</View>
                <Pressable onPress={() => setAttach(null)} hitSlop={10} style={({ pressed }) => [styles.attachClose, pressed && styles.pressed]}>
                  <Text style={styles.attachCloseTxt}>×</Text>
                </Pressable>
              </View>
            ) : null}
            <TextInput
              value={input}
              onChangeText={t => {
                setInput(t);
                if (error) {
                  setError('');
                }
              }}
              placeholder="Please type your message here..."
              placeholderTextColor="#9B9BAB"
              multiline
              maxLength={MAX_MESSAGE_LEN}
              textAlignVertical="top"
              style={styles.input}
            />
            <View style={styles.composeBar}>
              <Text style={styles.errorText} numberOfLines={2}>
                {error}
              </Text>
              <Pressable
                disabled={sending}
                onPress={send}
                style={({ pressed }) => [styles.sendBtn, pressed && styles.pressed, sending && styles.disabled]}>
                <Text style={styles.sendText}>{sending ? 'Sending...' : 'Send'}</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </ScreenWrapper>
  );
};

export default Chat;

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  pressed: {
    opacity: 0.75,
  },
  disabled: {
    opacity: 0.6,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: wp(6),
  },
  errorBig: {
    fontSize: fp(1.5),
    fontWeight: '700',
    color: '#6C6C7A',
    textAlign: 'center',
  },

  header: {
    paddingHorizontal: wp(4),
    paddingVertical: hp(1.2),
    backgroundColor: '#3F2E93',
    flexDirection: 'row',
    alignItems: 'center',
  },
  backBtn: {
    width: wp(9),
    height: wp(9),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp(2),
  },
  backIcon: {
    width: fp(2.4),
    height: fp(2.4),
    resizeMode: 'contain',
  },
  headerTitleWrap: {
    flex: 1,
  },
  headerTitle: {
    fontSize: fp(1.9),
    fontWeight: '800',
    color: '#FFFFFF',
  },
  headerSub: {
    marginTop: hp(0.2),
    fontSize: fp(1.2),
    fontWeight: '500',
    color: '#D8D3F2',
  },

  listContent: {
    paddingHorizontal: wp(3.5),
    paddingVertical: hp(1.4),
  },
  notice: {
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: wp(2.5),
    paddingVertical: hp(0.9),
    paddingHorizontal: wp(4),
    marginBottom: hp(1.4),
    maxWidth: '92%',
  },
  noticeText: {
    fontSize: fp(1.2),
    color: '#6C6C7A',
    textAlign: 'center',
  },
  dayWrap: {
    alignSelf: 'center',
    backgroundColor: '#E6E8F0',
    borderRadius: wp(4),
    paddingVertical: hp(0.35),
    paddingHorizontal: wp(3),
    marginBottom: hp(1.2),
  },
  dayText: {
    fontSize: fp(1.1),
    color: '#6C6C7A',
  },

  msgRow: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    marginBottom: hp(1.2),
  },
  msgRowMine: {
    justifyContent: 'flex-end',
  },
  bubble: {
    maxWidth: '80%',
    borderRadius: wp(4),
    paddingVertical: hp(1),
    paddingHorizontal: wp(3.5),
  },
  bubbleWide: {
    maxWidth: '92%',
  },
  bubbleMine: {
    backgroundColor: '#2563EB',
    borderBottomRightRadius: wp(1.2),
  },
  bubbleTheirs: {
    backgroundColor: '#FFFFFF',
    borderBottomLeftRadius: wp(1.2),
  },
  msgText: {
    fontSize: fp(1.45),
    color: '#111118',
    lineHeight: fp(2),
  },
  msgTextMine: {
    color: '#FFFFFF',
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginTop: hp(0.4),
  },
  metaText: {
    fontSize: fp(1.05),
    color: '#6C6C7A',
  },
  metaTextMine: {
    color: '#DCE6FF',
  },
  tick: {
    marginLeft: wp(1.2),
    fontSize: fp(1.1),
    color: '#DCE6FF',
  },
  tickRead: {
    color: '#FFFFFF',
    fontWeight: '900',
  },

  productCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E6E8F0',
    borderRadius: wp(3),
    padding: wp(2.5),
    backgroundColor: '#FFFFFF',
    marginBottom: hp(0.9),
  },
  productImg: {
    width: wp(14),
    height: wp(14),
    borderRadius: wp(2),
    resizeMode: 'contain',
    backgroundColor: '#F3F4F8',
  },
  productInfo: {
    flex: 1,
    marginLeft: wp(3),
  },
  productLabel: {
    fontSize: fp(1.0),
    letterSpacing: 0.6,
    color: '#6C6C7A',
  },
  productName: {
    marginTop: hp(0.3),
    fontSize: fp(1.3),
    fontWeight: '800',
    color: '#111118',
  },
  productMetaRow: {
    marginTop: hp(0.4),
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  productPrice: {
    fontSize: fp(1.3),
    fontWeight: '800',
    color: '#111118',
  },
  productDivider: {
    width: 1,
    height: fp(1.4),
    backgroundColor: '#DDE2EF',
    marginHorizontal: wp(2),
  },
  productMoq: {
    fontSize: fp(1.2),
    color: '#6C6C7A',
  },

  compose: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E6E8F0',
    paddingHorizontal: wp(3.5),
    paddingTop: hp(1.2),
    paddingBottom: hp(1.2),
  },
  attachWrap: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  attachClose: {
    width: wp(8),
    height: wp(8),
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: wp(1.5),
  },
  attachCloseTxt: {
    fontSize: fp(2.6),
    fontWeight: '700',
    color: '#6C6C7A',
  },
  input: {
    minHeight: hp(8),
    maxHeight: hp(18),
    borderWidth: 1,
    borderColor: '#2563EB',
    borderRadius: wp(3),
    paddingHorizontal: wp(3.5),
    paddingTop: hp(1.1),
    paddingBottom: hp(1.1),
    fontSize: fp(1.45),
    color: '#111118',
    backgroundColor: '#FFFFFF',
  },
  composeBar: {
    marginTop: hp(1),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  errorText: {
    flex: 1,
    fontSize: fp(1.15),
    color: '#DC2626',
    paddingRight: wp(3),
  },
  sendBtn: {
    height: hp(5),
    minWidth: wp(24),
    paddingHorizontal: wp(5),
    borderRadius: hp(2.5),
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendText: {
    color: '#FFFFFF',
    fontSize: fp(1.5),
    fontWeight: '800',
  },
});
