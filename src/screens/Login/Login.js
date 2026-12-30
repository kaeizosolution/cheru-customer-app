import React, {useState} from 'react';
import {
  Image,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {LOGO} from '../../assets/Icon';
import {fp, hp, wp} from '../../helpers/Dimensions';
import Button from '../../components/Button';
import Textbox from '../../components/Textbox';

const Login = ({navigation}) => {
  const [username, setUsername] = useState('atulmohindru@gmail.com');
  const [password, setPassword] = useState('Ronaldo@321');

  const onSignIn = () => {
    if (navigation?.navigate) {
      navigation.navigate('Review');
    }
  };

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.container}>
        <Image source={LOGO} style={styles.logo} />

        <Text style={styles.heading}>Welcome Back!</Text>
        <Text style={styles.subheading}>Let's continue your shopping journey</Text>

        <View style={styles.form}>
          <Text style={styles.label}>Username or email address</Text>
          <Textbox
            placeholder=""
            value={username}
            onChangeText={setUsername}
            style={styles.textboxWrap}
            inputStyle={styles.textbox}
            autoCapitalize="none"
            keyboardType="email-address"
          />

          <Text style={[styles.label, styles.labelSpacing]}>Password</Text>
          <Textbox
            placeholder=""
            value={password}
            onChangeText={setPassword}
            style={styles.textboxWrap}
            inputStyle={styles.textbox}
            secureTextEntry
          />

          <Pressable
            style={styles.forgotWrap}
            onPress={() => navigation?.navigate?.('Forgotpassword')}>
            <Text style={styles.forgot}>Forgot Password?</Text>
          </Pressable>

          <Button title="Sign In" onPress={onSignIn} style={styles.signInBtn} />
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Don't have an account? </Text>
          <Pressable onPress={() => navigation?.navigate?.('Register')}>
            <Text style={styles.footerLink}>Sign up</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
};

export default Login;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  container: {
    flex: 1,
    paddingHorizontal: wp(8),
    paddingTop: hp(4),
  },
  logo: {
    width: wp(60),
    height: hp(12),
    resizeMode: 'contain',
    alignSelf: 'center',
    marginBottom: hp(4),
  },
  heading: {
    fontSize: fp(2.4),
    fontWeight: '800',
    color: '#111118',
    textAlign: 'center',
  },
  subheading: {
    fontSize: fp(1.6),
    fontWeight: '500',
    color: '#6C6C7A',
    textAlign: 'center',
    marginTop: hp(0.8),
  },
  form: {
    marginTop: hp(4),
  },
  label: {
    fontSize: fp(1.5),
    fontWeight: '700',
    color: '#111118',
    marginBottom: hp(1),
  },
  labelSpacing: {
    marginTop: hp(2),
  },
  textboxWrap: {
    marginTop: 0,
  },
  textbox: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D7D7E0',
  },
  forgotWrap: {
    alignSelf: 'flex-end',
    marginTop: hp(1.5),
  },
  forgot: {
    fontSize: fp(1.5),
    fontWeight: '600',
    color: '#7F63FF',
  },
  signInBtn: {
    marginTop: hp(3),
  },
  footer: {
    marginTop: hp(5),
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  footerText: {
    fontSize: fp(1.5),
    color: '#6C6C7A',
    fontWeight: '500',
  },
  footerLink: {
    fontSize: fp(1.5),
    color: '#7F63FF',
    fontWeight: '700',
  },
});