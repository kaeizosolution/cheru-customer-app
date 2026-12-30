import React, {useEffect, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  ToastAndroid,
  View,
  Pressable,
  Modal,
  TextInput,
} from 'react-native';
import Header from '../../components/Header';
import ScreenWrapper from '../../components/ScreenWrapper';
import {fp, hp, wp} from '../../helpers/Dimensions';
import {APIURL} from '../../helpers/Constants';
import {getAccessToken} from '../../helpers/Auth';
import {useTranslation} from 'react-i18next';

const Wallet = ({navigation}) => {
  const {t} = useTranslation();
  const [balance, setBalance] = useState('0.00');
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [addVisible, setAddVisible] = useState(false);
  const [addAmount, setAddAmount] = useState('');
  const [paymentVisible, setPaymentVisible] = useState(false);
  const [banks, setBanks] = useState([]);
  const [banksLoading, setBanksLoading] = useState(false);
  const [selectedBankId, setSelectedBankId] = useState(null);
  const [addBankVisible, setAddBankVisible] = useState(false);
  const [holderName, setHolderName] = useState('');
  const [bankName, setBankName] = useState('');
  const [accNumber, setAccNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [savingBank, setSavingBank] = useState(false);
  const [addingMoney, setAddingMoney] = useState(false);
  const [withdrawVisible, setWithdrawVisible] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawing, setWithdrawing] = useState(false);

  const showToast = msg => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(msg, ToastAndroid.SHORT);
    } else {
      Alert.alert(msg);
    }
  };

  const onBack = () => {
    if (navigation?.goBack) {
      navigation.goBack();
    }
  };

  const loadWallet = async () => {
    const token = await getAccessToken();
    if (!token) {
      showToast(t('Please login again'));
      navigation?.navigate?.('Login');
      return;
    }

    try {
      setLoading(true);
      const res = await fetch(`${APIURL}/api/v1/Wallet`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });

      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true || json.message === 'success');
      if (!ok) {
        const msg = (json && (json.message || json.error)) || t('Failed to load wallet');
        showToast(msg);
        return;
      }

      const data = json?.data;
      if (data) {
        if (data.balance != null) {
          const balNum = Number(data.balance);
          setBalance(Number.isFinite(balNum) ? balNum.toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2}) : String(data.balance));
        }
        if (Array.isArray(data.transactions)) {
          setTransactions(data.transactions);
        } else {
          setTransactions([]);
        }
      }
    } catch (e) {
      showToast(t('Network error. Please try again'));
    } finally {
      setLoading(false);
    }
  };

  const loadBanks = async () => {
    const token = await getAccessToken();
    if (!token) {
      return;
    }

    try {
      setBanksLoading(true);
      const res = await fetch(`${APIURL}/api/v1/Wallet/list_banks`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });

      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true || json.message === 'success');
      if (!ok) {
        setBanks([]);
        return;
      }

      const rawBanks = json?.data?.banks ?? json?.data ?? [];
      const list = Array.isArray(rawBanks) ? rawBanks : [];
      setBanks(list);
      if (list.length > 0) {
        setSelectedBankId(list[0].id);
      }
    } catch (e) {
      setBanks([]);
    } finally {
      setBanksLoading(false);
    }
  };

  const onSaveBank = async () => {
    const token = await getAccessToken();
    if (!token) {
      showToast(t('Please login again'));
      navigation?.navigate?.('Login');
      return;
    }

    const hName = String(holderName || '').trim();
    const bName = String(bankName || '').trim();
    const aNum = String(accNumber || '').trim();
    const iCode = String(ifscCode || '').trim();

    if (!hName || !bName || !aNum || !iCode) {
      showToast(t('All fields are mandatory'));
      return;
    }

    try {
      setSavingBank(true);
      const body = new FormData();
      body.append('account_holder_name', hName);
      body.append('account_number', aNum);
      body.append('bank_name', bName);
      body.append('ifsc_code', iCode);

      const res = await fetch(`${APIURL}/api/v1/Wallet/save_bank`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body,
      });

      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true || json.message === 'success');
      if (!ok) {
        const msg = (json && (json.message || json.error)) || t('Failed to save bank details');
        showToast(msg);
        return;
      }

      showToast(t('Bank details added successfully'));
      setHolderName('');
      setBankName('');
      setAccNumber('');
      setIfscCode('');
      await loadBanks();
      setAddBankVisible(false);
      setPaymentVisible(true);
    } catch (e) {
      showToast(t('Network error. Please try again'));
    } finally {
      setSavingBank(false);
    }
  };

  const onAddMoney = async () => {
    if (banks.length === 0) {
      showToast(t('Please add at least one bank to add money'));
      return;
    }

    const token = await getAccessToken();
    if (!token) {
      showToast(t('Please login again'));
      navigation?.navigate?.('Login');
      return;
    }

    const amountVal = String(addAmount || '').trim();
    if (!amountVal || Number(amountVal) <= 0) {
      showToast(t('Please enter a valid amount'));
      return;
    }

    try {
      setAddingMoney(true);
      const body = new FormData();
      body.append('amount', amountVal);

      const res = await fetch(`${APIURL}/api/v1/Wallet/add_money`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body,
      });

      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true || json.message === 'success');
      if (!ok) {
        const msg = (json && (json.message || json.error)) || t('Failed to add money');
        showToast(msg);
        return;
      }

      showToast(t('Money has been added successfully'));
      setPaymentVisible(false);
      setAddAmount('');
      await loadWallet();
    } catch (e) {
      showToast(t('Network error. Please try again'));
    } finally {
      setAddingMoney(false);
    }
  };

  const onWithdraw = async () => {
    const token = await getAccessToken();
    if (!token) {
      showToast(t('Please login again'));
      navigation?.navigate?.('Login');
      return;
    }

    const amountVal = String(withdrawAmount || '').trim();
    if (!amountVal || Number(amountVal) <= 0) {
      showToast(t('Please enter a valid amount'));
      return;
    }

    try {
      setWithdrawing(true);
      const body = new FormData();
      body.append('amount', amountVal);

      const res = await fetch(`${APIURL}/api/v1/Wallet/withdraw`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body,
      });

      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true || json.message === 'success');
      if (!ok) {
        const msg = (json && (json.message || json.error)) || t('Failed to withdraw money');
        showToast(msg);
        return;
      }

      showToast(t('Money has been withdrawn successfully'));
      setWithdrawVisible(false);
      setWithdrawAmount('');
      await loadWallet();
    } catch (e) {
      showToast(t('Network error. Please try again'));
    } finally {
      setWithdrawing(false);
    }
  };

  useEffect(() => {
    loadWallet();
    loadBanks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <ScreenWrapper
      topColor="#3F2E93"
      bottomColor="#FFFFFF"
      barStyle="light-content"
      backgroundColor="#FFFFFF">
      <Header title={t('Wallet')} onBack={onBack} />

      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        {/* Buttons Row */}
        <View style={styles.buttonsRow}>
          <Pressable
            onPress={() => setAddVisible(true)}
            style={({pressed}) => [styles.actionBtn, styles.addBtn, pressed && styles.pressed]}>
            <Text style={styles.btnText}>{`+  ${t('Add Money')}`}</Text>
          </Pressable>
          <Pressable
            onPress={() => setWithdrawVisible(true)}
            style={({pressed}) => [styles.actionBtn, styles.withdrawBtn, pressed && styles.pressed]}>
            <Text style={styles.btnText}>{`↓  ${t('Withdraw')}`}</Text>
          </Pressable>
        </View>

        {/* Balance Card */}
        <View style={styles.balanceCard}>
          <Text style={styles.balanceLabel}>{t('Wallet balance')}</Text>
          <View style={styles.balanceValueRow}>
            <Text style={styles.currencySymbol}>$</Text>
            <Text style={styles.balanceValue}>{balance}</Text>
          </View>
        </View>

        {/* Recent Transactions Section */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>{t('Recent Transactions')}</Text>
          <View style={styles.sectionLine} />
        </View>

        {/* Transactions List */}
        <View style={styles.transactionsList}>
          {loading && transactions.length === 0 ? (
            <ActivityIndicator size="small" color="#3F2E93" style={styles.loader} />
          ) : transactions.length > 0 ? (
            transactions.map((tx, idx) => {
              const isCredit = String(tx.type || '').trim().toLowerCase() === 'credit';
              const title = isCredit ? t('Money added to wallet') : t('Withdraw money from wallet');
              const subtitle = tx.created_at || '';
              const displayAmount = `$ ${Number(tx.amount || 0).toLocaleString('en-US')}`;

              return (
                <View key={tx.id || idx} style={styles.txRow}>
                  <View style={styles.txLeft}>
                    <Text style={styles.txTitle}>{title}</Text>
                    <Text style={styles.txSubtitle}>{subtitle}</Text>
                  </View>
                  <Text
                    style={[
                      styles.txAmount,
                      isCredit ? styles.creditText : styles.debitText,
                    ]}>
                    {displayAmount}
                  </Text>
                </View>
              );
            })
          ) : (
            <Text style={styles.emptyText}>{t('No recent transactions')}</Text>
          )}
        </View>
      </ScrollView>

      <Modal
        visible={addVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAddVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            {/* Header */}
            <View style={styles.popupHeader}>
              <Text style={styles.popupTitle}>{t('Add Money')}</Text>
              <Pressable
                onPress={() => setAddVisible(false)}
                hitSlop={10}
                style={({pressed}) => [styles.popupCloseBtn, pressed && styles.pressed]}>
                <Text style={styles.popupCloseText}>×</Text>
              </Pressable>
            </View>

            {/* Input field */}
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>{t('Amount')}</Text>
              <View style={styles.inputBoxRow}>
                <Text style={styles.inputPrefix}>$</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="2000"
                  placeholderTextColor="#9B9BAB"
                  keyboardType="numeric"
                  value={addAmount}
                  onChangeText={setAddAmount}
                />
              </View>
            </View>

            {/* Quick Selection Chips */}
            <View style={styles.chipsRow}>
              {['1,000', '3,000', '5,000'].map(val => (
                <Pressable
                  key={val}
                  onPress={() => setAddAmount(val.replace(/,/g, ''))}
                  style={({pressed}) => [styles.chipBtn, pressed && styles.pressed]}>
                  <Text style={styles.chipText}>$ {val}</Text>
                </Pressable>
              ))}
            </View>

            {/* Action Buttons */}
            <Pressable
              onPress={() => {
                if (!addAmount || Number(addAmount) <= 0) {
                  showToast(t('Please enter a valid amount'));
                  return;
                }
                setAddVisible(false);
                setPaymentVisible(true);
              }}
              style={({pressed}) => [styles.popupBtn, styles.continueBtn, pressed && styles.pressed]}>
              <Text style={styles.continueBtnText}>{t('Continue')}</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                setAddVisible(false);
                setAddAmount('');
              }}
              style={({pressed}) => [styles.popupBtn, styles.cancelBtn, pressed && styles.pressed]}>
              <Text style={styles.cancelBtnText}>{t('Cancel')}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal
        visible={paymentVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPaymentVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            {/* Header */}
            <View style={styles.popupHeader}>
              <Text style={styles.popupTitle}>{t('Select payment method')}</Text>
              <Pressable
                onPress={() => setPaymentVisible(false)}
                hitSlop={10}
                style={({pressed}) => [styles.popupCloseBtn, pressed && styles.pressed]}>
                <Text style={styles.popupCloseText}>×</Text>
              </Pressable>
            </View>

            {/* Bank account selection list */}
            {banksLoading ? (
              <ActivityIndicator size="small" color="#3F2E93" style={styles.loader} />
            ) : banks.length > 0 ? (
              banks.map(bank => {
                const isSelected = selectedBankId === bank.id;
                const formattedName = `${bank.bank_name || ''} ****${String(bank.account_number || '').slice(-4)}`;
                return (
                  <Pressable
                    key={bank.id}
                    onPress={() => setSelectedBankId(bank.id)}
                    style={styles.bankAccountRow}>
                    <View style={styles.radioButtonOuter}>
                      {isSelected ? <View style={styles.radioButtonInner} /> : null}
                    </View>
                    <Text style={styles.bankNameText}>{formattedName}</Text>
                  </Pressable>
                );
              })
            ) : (
              <Text style={styles.emptyText}>{t('No linked bank accounts found')}</Text>
            )}

            {/* Add Bank Account option */}
            <View style={styles.addBankWrap}>
              <Pressable
                onPress={() => {
                  setPaymentVisible(false);
                  setAddBankVisible(true);
                }}
                style={({pressed}) => [styles.addBankBtn, pressed && styles.pressed]}>
                <Text style={styles.addBankBtnText}>+ {t('Add Bank Account')}</Text>
              </Pressable>
            </View>

            {/* Divider */}
            <View style={styles.popupDivider} />

            {/* Pay Button */}
            <Pressable
              disabled={addingMoney}
              onPress={onAddMoney}
              style={({pressed}) => [styles.popupBtn, styles.continueBtn, pressed && styles.pressed]}>
              <Text style={styles.continueBtnText}>{addingMoney ? t('Processing...') : t('Pay Amount', {amount: `$${addAmount}`})}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal
        visible={addBankVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAddBankVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            {/* Header */}
            <View style={styles.popupHeader}>
              <Text style={styles.popupTitle}>{t('Add Bank Details')}</Text>
              <Pressable
                onPress={() => {
                  setAddBankVisible(false);
                  setPaymentVisible(true);
                }}
                hitSlop={10}
                style={({pressed}) => [styles.popupCloseBtn, pressed && styles.pressed]}>
                <Text style={styles.popupCloseText}>×</Text>
              </Pressable>
            </View>

            {/* Grid Layout of Fields */}
            <View style={styles.gridRow}>
              <View style={styles.gridCol}>
                <Text style={styles.gridLabel}>{t('Account Holder Name')}</Text>
                <TextInput
                  style={styles.gridInput}
                  placeholder="Prashant K"
                  placeholderTextColor="#9B9BAB"
                  value={holderName}
                  onChangeText={setHolderName}
                />
              </View>
              <View style={styles.gridCol}>
                <Text style={styles.gridLabel}>{t('Bank Name')}</Text>
                <TextInput
                  style={styles.gridInput}
                  placeholder="HDFC"
                  placeholderTextColor="#9B9BAB"
                  value={bankName}
                  onChangeText={setBankName}
                />
              </View>
            </View>

            <View style={styles.gridRow}>
              <View style={styles.gridCol}>
                <Text style={styles.gridLabel}>{t('Account Number')}</Text>
                <TextInput
                  style={styles.gridInput}
                  placeholder="2345400456"
                  placeholderTextColor="#9B9BAB"
                  keyboardType="numeric"
                  value={accNumber}
                  onChangeText={setAccNumber}
                />
              </View>
              <View style={styles.gridCol}>
                <Text style={styles.gridLabel}>{t('IFSC Code')}</Text>
                <TextInput
                  style={styles.gridInput}
                  placeholder="HDF0000234"
                  placeholderTextColor="#9B9BAB"
                  autoCapitalize="characters"
                  value={ifscCode}
                  onChangeText={setIfscCode}
                />
              </View>
            </View>

            {/* Action Buttons */}
            <View style={styles.gridBtnRow}>
              <Pressable
                onPress={() => {
                  setAddBankVisible(false);
                  setPaymentVisible(true);
                }}
                style={({pressed}) => [styles.gridCancelBtn, pressed && styles.pressed]}>
                <Text style={styles.gridCancelText}>{t('Cancel')}</Text>
              </Pressable>
              <Pressable
                disabled={savingBank}
                onPress={onSaveBank}
                style={({pressed}) => [styles.gridSaveBtn, pressed && styles.pressed]}>
                <Text style={styles.gridSaveText}>{savingBank ? t('Saving...') : t('Save')}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={withdrawVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setWithdrawVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            {/* Header */}
            <View style={styles.popupHeader}>
              <Text style={styles.popupTitle}>{t('Withdraw')}</Text>
              <Pressable
                onPress={() => setWithdrawVisible(false)}
                hitSlop={10}
                style={({pressed}) => [styles.popupCloseBtn, pressed && styles.pressed]}>
                <Text style={styles.popupCloseText}>×</Text>
              </Pressable>
            </View>

            {/* Input field */}
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>{t('Amount')}</Text>
              <View style={styles.inputBoxRow}>
                <TextInput
                  style={styles.textInput}
                  placeholder={t('Enter amount')}
                  placeholderTextColor="#9B9BAB"
                  keyboardType="numeric"
                  value={withdrawAmount}
                  onChangeText={setWithdrawAmount}
                />
              </View>
            </View>

            {/* Action Buttons */}
            <View style={styles.gridBtnRow}>
              <Pressable
                onPress={() => {
                  setWithdrawVisible(false);
                  setWithdrawAmount('');
                }}
                style={({pressed}) => [styles.gridCancelBtn, pressed && styles.pressed]}>
                <Text style={styles.gridCancelText}>{t('Cancel')}</Text>
              </Pressable>
              <Pressable
                disabled={withdrawing}
                onPress={onWithdraw}
                style={({pressed}) => [styles.gridSaveBtn, pressed && styles.pressed]}>
                <Text style={styles.gridSaveText}>{withdrawing ? t('Submitting...') : t('Submit')}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScreenWrapper>
  );
};

export default Wallet;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: wp(5),
    paddingTop: hp(2.5),
  },
  buttonsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: wp(4),
    marginBottom: hp(2.5),
  },
  actionBtn: {
    flex: 1,
    height: hp(6.5),
    borderRadius: wp(3),
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtn: {
    backgroundColor: '#23A455',
  },
  withdrawBtn: {
    backgroundColor: '#6B59D3',
  },
  btnText: {
    color: '#FFFFFF',
    fontSize: fp(1.6),
    fontWeight: '700',
  },
  balanceCard: {
    backgroundColor: '#0A1E31',
    borderRadius: wp(4),
    paddingVertical: hp(3),
    paddingHorizontal: wp(6),
    marginBottom: hp(3.5),
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  balanceLabel: {
    color: '#F5C34B',
    fontSize: fp(1.45),
    fontWeight: '600',
    marginBottom: hp(0.8),
  },
  balanceValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  currencySymbol: {
    color: '#FFFFFF',
    fontSize: fp(2.2),
    fontWeight: '700',
    marginRight: wp(2),
  },
  balanceValue: {
    color: '#FFFFFF',
    fontSize: fp(3.8),
    fontWeight: '800',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: hp(2),
  },
  sectionTitle: {
    fontSize: fp(1.55),
    fontWeight: '800',
    color: '#111118',
    marginRight: wp(3),
  },
  sectionLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E6E8F0',
  },
  transactionsList: {
    marginBottom: hp(4),
  },
  txRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: hp(1.8),
    borderBottomWidth: 1,
    borderBottomColor: '#E6E8F0',
  },
  txLeft: {
    flex: 1,
    paddingRight: wp(4),
  },
  txTitle: {
    fontSize: fp(1.45),
    fontWeight: '800',
    color: '#111118',
    marginBottom: hp(0.4),
  },
  txSubtitle: {
    fontSize: fp(1.25),
    fontWeight: '500',
    color: '#6C6C7A',
  },
  txAmount: {
    fontSize: fp(1.45),
    fontWeight: '800',
  },
  creditText: {
    color: '#23A455',
  },
  debitText: {
    color: '#D93025',
  },
  loader: {
    paddingVertical: hp(3),
  },
  emptyText: {
    paddingVertical: hp(3),
    textAlign: 'center',
    fontSize: fp(1.35),
    fontWeight: '700',
    color: '#6C6C7A',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    width: wp(90),
    borderRadius: wp(4),
    padding: wp(6),
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 4},
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 5,
  },
  popupHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: hp(2.5),
  },
  popupTitle: {
    fontSize: fp(2.0),
    fontWeight: '900',
    color: '#0C1E3F',
  },
  popupCloseBtn: {
    width: hp(3.5),
    height: hp(3.5),
    borderRadius: hp(1.75),
    backgroundColor: '#F3F4F8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  popupCloseText: {
    fontSize: fp(2.2),
    fontWeight: '700',
    color: '#111118',
    marginTop: -hp(0.2),
  },
  inputContainer: {
    marginBottom: hp(2),
  },
  inputLabel: {
    fontSize: fp(1.2),
    fontWeight: '700',
    color: '#9B9BAB',
    marginBottom: hp(0.8),
  },
  inputBoxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E6E8F0',
    borderRadius: wp(2.5),
    paddingHorizontal: wp(4),
    height: hp(6.5),
  },
  inputPrefix: {
    fontSize: fp(1.7),
    fontWeight: '700',
    color: '#111118',
    marginRight: wp(2),
  },
  textInput: {
    flex: 1,
    fontSize: fp(1.7),
    fontWeight: '700',
    color: '#111118',
    padding: 0,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: wp(4),
    marginBottom: hp(3.5),
  },
  chipBtn: {
    borderWidth: 1,
    borderColor: '#E6E8F0',
    borderRadius: wp(2.5),
    paddingVertical: hp(0.8),
    paddingHorizontal: wp(4),
  },
  chipText: {
    fontSize: fp(1.4),
    fontWeight: '700',
    color: '#111118',
  },
  popupBtn: {
    height: hp(6),
    borderRadius: wp(2.5),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: hp(1.5),
  },
  continueBtn: {
    backgroundColor: '#F5C34B',
  },
  continueBtnText: {
    color: '#111118',
    fontSize: fp(1.5),
    fontWeight: '800',
  },
  cancelBtn: {
    backgroundColor: '#F3F4F8',
    marginBottom: 0,
  },
  cancelBtnText: {
    color: '#111118',
    fontSize: fp(1.5),
    fontWeight: '800',
  },
  pressed: {
    opacity: 0.75,
  },
  bankAccountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E6E8F0',
    borderRadius: wp(2.5),
    paddingHorizontal: wp(4),
    height: hp(6.5),
    marginBottom: hp(2),
  },
  radioButtonOuter: {
    width: hp(2.4),
    height: hp(2.4),
    borderRadius: hp(1.2),
    borderWidth: 2,
    borderColor: '#2D6CDF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp(3),
  },
  radioButtonInner: {
    width: hp(1.2),
    height: hp(1.2),
    borderRadius: hp(0.6),
    backgroundColor: '#2D6CDF',
  },
  bankNameText: {
    fontSize: fp(1.5),
    fontWeight: '800',
    color: '#111118',
  },
  addBankWrap: {
    alignItems: 'center',
    marginBottom: hp(3),
  },
  addBankBtn: {
    backgroundColor: '#F3F4F8',
    borderRadius: wp(2.5),
    paddingVertical: hp(1),
    paddingHorizontal: wp(4),
  },
  addBankBtnText: {
    fontSize: fp(1.35),
    fontWeight: '700',
    color: '#111118',
  },
  popupDivider: {
    height: 1,
    backgroundColor: '#E6E8F0',
    marginBottom: hp(2.5),
  },
  gridRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: wp(4),
    marginBottom: hp(2),
  },
  gridCol: {
    flex: 1,
  },
  gridLabel: {
    fontSize: fp(1.2),
    fontWeight: '700',
    color: '#9B9BAB',
    marginBottom: hp(0.8),
  },
  gridInput: {
    borderWidth: 1,
    borderColor: '#E6E8F0',
    borderRadius: wp(2.5),
    paddingHorizontal: wp(4),
    height: hp(6.5),
    fontSize: fp(1.45),
    fontWeight: '700',
    color: '#111118',
  },
  gridBtnRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: wp(4),
    marginTop: hp(2),
  },
  gridCancelBtn: {
    backgroundColor: '#6C757D',
    borderRadius: wp(2.5),
    paddingVertical: hp(1.2),
    paddingHorizontal: wp(5),
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridCancelText: {
    fontSize: fp(1.45),
    fontWeight: '800',
    color: '#FFFFFF',
  },
  gridSaveBtn: {
    backgroundColor: '#F5C34B',
    borderRadius: wp(2.5),
    paddingVertical: hp(1.2),
    paddingHorizontal: wp(6),
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridSaveText: {
    fontSize: fp(1.45),
    fontWeight: '800',
    color: '#111118',
  },
});