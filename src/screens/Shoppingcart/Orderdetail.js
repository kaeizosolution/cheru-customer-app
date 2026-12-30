import React, {useMemo, useState} from 'react';
import {Alert, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import Header from '../../components/Header';
import ScreenWrapper from '../../components/ScreenWrapper';
import {fp, hp, wp} from '../../helpers/Dimensions';

const Orderdetail = ({navigation}) => {
  const onBack = () => {
    if (navigation?.goBack) {
      navigation.goBack();
    }
  };

  const orderId = useMemo(() => '#CH-2045879', []);
  const dateText = useMemo(() => 'Placed on 26 Nov 2025', []);
  const [status] = useState('Confirmed');

  const summary = useMemo(
    () => ({
      items: [
        {id: '1', name: 'Apple MacBook Pro with M1 Chip x 2', price: '$225'},
        {id: '2', name: 'Apple MacBook Pro with M1 Chip x 2', price: '$225'},
      ],
      subTotal: '$900',
      shipping: '$20',
      total: '$920',
    }),
    [],
  );

  const address = useMemo(
    () => ({
      tag: 'Home',
      person: 'Varun Tanwar',
      addr1: 'Flat 101, ABC Apartments, Sector 10',
      addr2: 'New Delhi - 110034',
      phone: 'Phone: 9876543210',
    }),
    [],
  );

  const paymentDelivery = useMemo(
    () => ({
      paymentMethod: 'UPI',
      paymentStatus: 'Paid',
      deliveryType: 'Standard Delivery',
      eta: '30 Nov – 2 Dec',
    }),
    [],
  );

  return (
    <ScreenWrapper topColor="#3F2E93" bottomColor="#FFFFFF" barStyle="light-content" backgroundColor="#FFFFFF">
      <Header title={`Order ${orderId}`} onBack={onBack} />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>Order {orderId}</Text>
        <Text style={styles.subTitle}>{dateText}</Text>

        <View style={styles.topRow}>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Status</Text>
            <View style={styles.statusPill}>
              <Text style={styles.statusText}>{status}</Text>
            </View>
          </View>

          <View style={styles.actionRow}>
            <Pressable
              onPress={() => Alert.alert('Track Order')}
              style={({pressed}) => [styles.trackBtn, pressed && styles.pressed]}>
              <Text style={styles.trackText}>Track Order</Text>
            </Pressable>

            <Pressable
              onPress={() => Alert.alert('Download Invoice')}
              style={({pressed}) => [styles.outlineSmallBtn, pressed && styles.pressed]}>
              <Text style={styles.outlineSmallText}>Download Invoice</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>Order Summary</Text>

          {summary.items.map(it => (
            <View key={it.id} style={styles.summaryRow}>
              <Text style={styles.summaryItem} numberOfLines={1}>
                {it.name}
              </Text>
              <Text style={styles.summaryPrice}>{it.price}</Text>
            </View>
          ))}

          <View style={styles.summaryDivider} />

          <View style={styles.totalLine}>
            <Text style={styles.totalLabelMuted}>Sub Total</Text>
            <Text style={styles.totalValue}>{summary.subTotal}</Text>
          </View>
          <View style={styles.totalLine}>
            <Text style={styles.totalLabelMuted}>Shipping</Text>
            <Text style={styles.totalValue}>{summary.shipping}</Text>
          </View>
          <View style={styles.totalLine}>
            <Text style={styles.totalLabelMuted}>Total</Text>
            <Text style={styles.totalValue}>{summary.total}</Text>
          </View>
        </View>

        <View style={styles.highlightCard}>
          <Text style={styles.blockTitle}>Shipping Address</Text>
          <Text style={styles.addrLineBold}>{address.tag}</Text>
          <Text style={styles.addrLineBold}>{address.person}</Text>
          <Text style={styles.addrLine}>{address.addr1}</Text>
          <Text style={styles.addrLine}>{address.addr2}</Text>
          <Text style={styles.addrLine}>{address.phone}</Text>

          <View style={styles.blockDivider} />

          <Text style={styles.blockTitle}>Payment & Delivery</Text>
          <View style={styles.kvRow}>
            <Text style={styles.kLabel}>Payment Method:</Text>
            <Text style={styles.kValue}>{paymentDelivery.paymentMethod}</Text>
          </View>
          <View style={styles.kvRow}>
            <Text style={styles.kLabel}>Payment Status:</Text>
            <Text style={styles.kValue}>{paymentDelivery.paymentStatus}</Text>
          </View>
          <View style={styles.kvRow}>
            <Text style={styles.kLabel}>Delivery Type:</Text>
            <Text style={styles.kValue}>{paymentDelivery.deliveryType}</Text>
          </View>
          <View style={styles.kvRow}>
            <Text style={styles.kLabel}>Estimated Arrival:</Text>
            <Text style={styles.kValue}>{paymentDelivery.eta}</Text>
          </View>
        </View>

        <View style={styles.bottomRow}>
          <Pressable
            onPress={() => navigation?.navigate?.('Order')}
            style={({pressed}) => [styles.outlineBtn, pressed && styles.pressedBtn]}>
            <Text style={styles.outlineArrow}>←</Text>
            <Text style={styles.outlineText}>Back to My Orders</Text>
          </Pressable>

          <Pressable
            onPress={() => navigation?.navigate?.('Listing')}
            style={({pressed}) => [styles.outlineBtn, pressed && styles.pressedBtn]}>
            <Text style={styles.outlineText}>Continue Shopping</Text>
            <Text style={styles.outlineArrow}>→</Text>
          </Pressable>
        </View>
      </ScrollView>
    </ScreenWrapper>
  );
};

export default Orderdetail;

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: wp(6),
    paddingTop: hp(1.6),
    paddingBottom: hp(2.2),
  },
  pressed: {
    opacity: 0.75,
  },
  pressedBtn: {
    opacity: 0.9,
  },

  title: {
    fontSize: fp(1.55),
    fontWeight: '900',
    color: '#111118',
  },
  subTitle: {
    marginTop: hp(0.35),
    fontSize: fp(1.15),
    fontWeight: '600',
    color: '#6C6C7A',
  },

  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginTop: hp(1.3),
    marginBottom: hp(1.2),
  },
  statusRow: {
    flex: 1,
    paddingRight: wp(2),
  },
  statusLabel: {
    fontSize: fp(1.1),
    fontWeight: '700',
    color: '#6C6C7A',
  },
  statusPill: {
    marginTop: hp(0.5),
    alignSelf: 'flex-start',
    backgroundColor: '#E9F9EF',
    borderWidth: 1,
    borderColor: '#39B66A',
    paddingHorizontal: wp(3),
    paddingVertical: hp(0.5),
    borderRadius: wp(6),
  },
  statusText: {
    fontSize: fp(1.1),
    fontWeight: '900',
    color: '#39B66A',
  },

  actionRow: {
    alignItems: 'flex-end',
    gap: hp(0.9),
  },
  trackBtn: {
    alignSelf: 'flex-end',
    backgroundColor: '#F5C34B',
    borderRadius: wp(5),
    paddingHorizontal: wp(4.2),
    paddingVertical: hp(0.85),
  },
  trackText: {
    fontSize: fp(1.1),
    fontWeight: '900',
    color: '#111118',
  },
  outlineSmallBtn: {
    alignSelf: 'flex-end',
    borderWidth: 1,
    borderColor: '#443297',
    borderRadius: wp(5),
    paddingHorizontal: wp(4.2),
    paddingVertical: hp(0.85),
    backgroundColor: '#FFFFFF',
  },
  outlineSmallText: {
    fontSize: fp(1.05),
    fontWeight: '900',
    color: '#443297',
  },

  summaryCard: {
    borderWidth: 1,
    borderColor: '#B9B9C8',
    borderRadius: wp(3),
    paddingHorizontal: wp(4),
    paddingVertical: hp(1.8),
    backgroundColor: '#FFFFFF',
    marginBottom: hp(1.6),
  },
  summaryTitle: {
    fontSize: fp(1.5),
    fontWeight: '900',
    color: '#111118',
    marginBottom: hp(1.4),
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: hp(0.9),
  },
  summaryItem: {
    flex: 1,
    paddingRight: wp(3),
    fontSize: fp(1.25),
    fontWeight: '600',
    color: '#111118',
  },
  summaryPrice: {
    fontSize: fp(1.25),
    fontWeight: '800',
    color: '#111118',
  },
  summaryDivider: {
    height: 1,
    backgroundColor: '#E6E8F0',
    marginVertical: hp(1.2),
  },
  totalLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: hp(0.7),
  },
  totalLabelMuted: {
    fontSize: fp(1.25),
    fontWeight: '600',
    color: '#9B9BAB',
  },
  totalValue: {
    fontSize: fp(1.25),
    fontWeight: '800',
    color: '#111118',
  },

  highlightCard: {
    borderWidth: 1,
    borderColor: '#B9B9C8',
    borderRadius: wp(3),
    paddingHorizontal: wp(4),
    paddingVertical: hp(1.8),
    backgroundColor: '#FFF4D8',
    marginBottom: hp(2),
  },
  blockTitle: {
    fontSize: fp(1.25),
    fontWeight: '900',
    color: '#111118',
    marginBottom: hp(0.8),
  },
  addrLineBold: {
    fontSize: fp(1.2),
    fontWeight: '900',
    color: '#111118',
    marginBottom: hp(0.35),
  },
  addrLine: {
    fontSize: fp(1.15),
    fontWeight: '600',
    color: '#111118',
    marginBottom: hp(0.35),
  },
  blockDivider: {
    height: 1,
    backgroundColor: '#E6E8F0',
    marginVertical: hp(1.2),
  },
  kvRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: hp(0.45),
  },
  kLabel: {
    fontSize: fp(1.1),
    fontWeight: '700',
    color: '#111118',
    marginRight: wp(1.6),
  },
  kValue: {
    fontSize: fp(1.1),
    fontWeight: '600',
    color: '#111118',
  },

  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: wp(3),
    marginTop: hp(0.4),
    marginBottom: hp(0.5),
  },
  outlineBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#443297',
    borderRadius: wp(2.5),
    paddingVertical: hp(1.1),
    paddingHorizontal: wp(3),
    backgroundColor: '#FFFFFF',
  },
  outlineText: {
    fontSize: fp(1.2),
    fontWeight: '900',
    color: '#443297',
  },
  outlineArrow: {
    fontSize: fp(1.75),
    fontWeight: '900',
    color: '#443297',
    marginHorizontal: wp(2.2),
    marginTop: -hp(0.1),
  },
});
