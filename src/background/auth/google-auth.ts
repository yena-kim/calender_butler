export class GoogleAuthService {
  private readonly SCOPES = [
    'https://www.googleapis.com/auth/calendar',
    'https://www.googleapis.com/auth/userinfo.email',
    'https://www.googleapis.com/auth/userinfo.profile'
  ];

  async getAuthToken(): Promise<string> {
    try {
      console.log('🔐 Requesting Google auth token...');
      console.log('🔧 OAuth2 client ID: 336671615552-v2qjgjtjpk5qklunhrhe480smrb4ppl4.apps.googleusercontent.com');
      console.log('🎯 Requested scopes:', this.SCOPES);
      
      // 기존 토큰을 먼저 제거하여 새로 인증받기
      console.log('🧹 Step 1: Clearing existing auth tokens...');
      await this.removeAuthToken();
      console.log('✅ Step 1 completed: All existing tokens cleared');
      
      console.log('🔑 Step 2: Requesting new OAuth token with interactive=true...');
      const token = await chrome.identity.getAuthToken({
        interactive: true,
        scopes: this.SCOPES
      });
      
      console.log('📋 Step 3: Analyzing token result...');
      console.log('Token type:', typeof token);
      console.log('Token value:', token ? '(exists)' : '(null/undefined)');
      
      if (!token) {
        console.error('❌ CRITICAL: No token received from chrome.identity.getAuthToken');
        console.error('🔍 Diagnosis checklist:');
        console.error('   ✓ OAuth2 client_id in manifest.json');
        console.error('   ✓ Google Cloud Console OAuth configuration');
        console.error('   ✓ User permission dialog appeared');
        console.error('   ✓ Network connectivity');
        console.error('   ✓ Chrome extension permissions');
        throw new Error('AUTH_TOKEN_NULL');
      }
      
      // Chrome.identity.getAuthToken이 object를 반환할 수 있으므로 안전하게 처리
      let tokenStr: string;
      if (typeof token === 'string') {
        tokenStr = token;
      } else if (typeof token === 'object' && token && 'token' in token) {
        tokenStr = (token as any).token;
      } else {
        console.error('❌ CRITICAL: Unexpected token format:', typeof token, token);
        throw new Error('AUTH_TOKEN_INVALID_FORMAT');
      }
      
      console.log('✅ Step 3 completed: Token received');
      console.log('🔍 Token details:');
      console.log('   - Type extracted:', typeof tokenStr);
      console.log('   - Length:', tokenStr?.length || 'undefined');
      
      if (tokenStr && typeof tokenStr === 'string') {
        console.log('   - Starts with:', tokenStr.substring(0, 10) + '...');
        console.log('   - Type check:', /^ya29\./.test(tokenStr) ? 'Valid OAuth2 format' : 'Unexpected format');
      } else {
        console.error('❌ CRITICAL: tokenStr is not a string:', typeof tokenStr);
        throw new Error('AUTH_TOKEN_NOT_STRING');
      }
      
      console.log('🔍 Step 4: Validating token...');
      const isValid = await this.validateToken(tokenStr);
      console.log('✅ Step 4 completed: Token validation result:', isValid);
      
      if (!isValid) {
        console.error('❌ CRITICAL: Token validation failed');
        throw new Error('AUTH_TOKEN_INVALID');
      }
      
      // 사용자 정보 확인 (토큰으로 어떤 계정인지 파악)
      try {
        console.log('👤 Step 5: Fetching user profile info...');
        const userInfo = await this.getUserInfo(tokenStr);
        console.log('👤 Authenticated user:');
        console.log('   - Email:', userInfo.email || 'N/A');
        console.log('   - Name:', userInfo.name || 'N/A');
        console.log('   - Picture:', userInfo.picture ? 'Available' : 'N/A');
        console.log('   - Verified:', userInfo.verified_email || 'N/A');
      } catch (userInfoError) {
        console.warn('⚠️ Could not fetch user info (non-critical):', userInfoError);
      }
      
      console.log('🎉 OAuth flow completed successfully!');
      return tokenStr;
      
    } catch (error) {
      console.error('❌ OAUTH FLOW FAILED:', error);
      console.error('📊 Error analysis:');
      console.error('   - Error type:', typeof error);
      console.error('   - Error message:', error instanceof Error ? error.message : String(error));
      console.error('   - Error stack:', error instanceof Error ? error.stack : 'No stack trace');
      
      if (error instanceof Error) {
        const message = error.message.toLowerCase();
        console.error('🔍 Error categorization:');
        
        if (message.includes('user') && (message.includes('denied') || message.includes('cancelled'))) {
          console.error('   → Category: USER_DENIED');
          console.error('   → Action: User manually cancelled OAuth dialog');
          throw new Error('AUTH_USER_DENIED');
        }
        
        if (message.includes('network') || message.includes('connection')) {
          console.error('   → Category: NETWORK_ERROR');
          console.error('   → Action: Check internet connection');
          throw new Error('AUTH_NETWORK_ERROR');
        }
        
        if (message.includes('oauth') || message.includes('client')) {
          console.error('   → Category: OAUTH_CONFIG_ERROR');
          console.error('   → Action: Check Google Cloud Console configuration');
          throw new Error('AUTH_CONFIG_ERROR');
        }
        
        if (message.includes('permission') || message.includes('scope')) {
          console.error('   → Category: PERMISSION_ERROR');
          console.error('   → Action: Grant required permissions');
          throw new Error('AUTH_PERMISSION_ERROR');
        }
      }
      
      console.error('   → Category: UNKNOWN_ERROR');
      throw new Error('AUTH_UNKNOWN_ERROR');
    }
  }

  async removeAuthToken(): Promise<void> {
    try {
      console.log('🧹 Removing cached auth tokens...');
      const token = await chrome.identity.getAuthToken({ interactive: false });
      if (token && typeof token === 'string') {
        await chrome.identity.removeCachedAuthToken({ token: token });
        console.log('✅ Cached token removed');
        
        // Google에서도 토큰 폐기
        try {
          await fetch(`https://accounts.google.com/o/oauth2/revoke?token=${token}`, {
            method: 'POST'
          });
          console.log('✅ Token revoked from Google servers');
        } catch (revokeError) {
          console.warn('⚠️ Failed to revoke token from Google:', revokeError);
        }
      }
      
      // 추가로 모든 Google 관련 토큰 제거
      await chrome.identity.clearAllCachedAuthTokens();
      console.log('✅ All cached tokens cleared');
    } catch (error) {
      console.log('⚠️ Error removing tokens (this is normal):', error);
    }
  }

  // 강제 토큰 정리 (OAuth 스코프 변경 시 사용)
  async forceCleanAllTokens(): Promise<void> {
    try {
      console.log('🔥 === FORCE CLEANING ALL TOKENS ===');
      console.log('💡 This is needed after OAuth scope changes');
      
      // 1. Chrome identity API 토큰 정리
      try {
        await chrome.identity.clearAllCachedAuthTokens();
        console.log('✅ Cleared all cached auth tokens');
      } catch (e) {
        console.warn('⚠️ Could not clear cached tokens:', e);
      }
      
      // 2. 현재 토큰도 개별적으로 제거
      try {
        const currentToken = await chrome.identity.getAuthToken({ interactive: false });
        if (currentToken && typeof currentToken === 'string') {
          await chrome.identity.removeCachedAuthToken({ token: currentToken });
          console.log('✅ Removed current token');
          
          // Google에서도 폐기
          await fetch(`https://accounts.google.com/o/oauth2/revoke?token=${currentToken}`, {
            method: 'POST'
          });
          console.log('✅ Revoked token from Google');
        }
      } catch (e) {
        console.log('ℹ️ No current token to remove');
      }
      
      console.log('🔥 FORCE CLEANUP COMPLETED - Please re-authorize');
    } catch (error) {
      console.error('❌ Force cleanup failed:', error);
    }
  }

  async validateToken(token: string): Promise<boolean> {
    try {
      console.log('🔍 Validating OAuth token...');
      const response = await fetch(
        `https://www.googleapis.com/oauth2/v1/tokeninfo?access_token=${token}`
      );
      
      if (response.ok) {
        const tokenInfo = await response.json();
        console.log('✅ Token validation successful:', {
          scope: tokenInfo.scope,
          expires_in: tokenInfo.expires_in,
          audience: tokenInfo.audience
        });
        
        // Calendar 스코프가 포함되어 있는지 확인
        const hasCalendarScope = tokenInfo.scope && 
          tokenInfo.scope.includes('https://www.googleapis.com/auth/calendar');
        
        if (!hasCalendarScope) {
          console.log('❌ Token does not have calendar scope');
          return false;
        }
        
        return true;
      } else {
        console.log('❌ Token validation failed:', response.status, response.statusText);
        return false;
      }
    } catch (error) {
      console.log('❌ Token validation error:', error);
      return false;
    }
  }

  // 토큰 갱신 (만료된 토큰 처리)
  async refreshToken(): Promise<string> {
    try {
      console.log('🔄 Refreshing OAuth token...');
      // 캐시된 토큰 제거
      const oldToken = await chrome.identity.getAuthToken({ interactive: false });
      if (oldToken && typeof oldToken === 'string') {
        await chrome.identity.removeCachedAuthToken({ token: oldToken });
        console.log('✅ Old token removed for refresh');
      }
      
      // 새 토큰 요청
      const newToken = await this.getAuthToken();
      console.log('✅ Token refreshed successfully');
      return newToken;
    } catch (error) {
      console.error('❌ Failed to refresh token:', error);
      throw error;
    }
  }

  // 안전한 토큰 획득 (검증 포함)
  async getValidToken(): Promise<string> {
    let token = await chrome.identity.getAuthToken({ interactive: false });
    
    if (token && await this.validateToken(token as string)) {
      return token as string;
    }
    
    // 토큰이 유효하지 않으면 갱신
    return await this.refreshToken();
  }

  // 사용자 로그아웃
  async signOut(): Promise<void> {
    try {
      const token = await chrome.identity.getAuthToken({ interactive: false });
      if (token) {
        // 토큰 제거
        await chrome.identity.removeCachedAuthToken({ token: token as string });
        
        // Google에서 토큰 폐기
        await fetch(`https://accounts.google.com/o/oauth2/revoke?token=${token}`, {
          method: 'POST'
        });
      }
    } catch (error) {
      console.error('Sign out error:', error);
    }
  }

  async getUserInfo(token: string): Promise<{
    email?: string;
    name?: string;
    picture?: string;
    verified_email?: boolean;
  }> {
    try {
      const response = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (!response.ok) {
        throw new Error(`Failed to fetch user info: ${response.status}`);
      }
      
      return await response.json();
    } catch (error) {
      console.error('Failed to get user info:', error);
      throw error;
    }
  }
} 