
package com.web.ecom.config;

import java.util.Arrays;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.AuthenticationProvider;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import com.web.ecom.service.CustomerUserDetailsService;

@Configuration
public class SecurityConfig {

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
    
    @Bean
    public AuthenticationProvider authenticationProvider(CustomerUserDetailsService userDetailsService,
            PasswordEncoder passwordEncoder )
    {
        DaoAuthenticationProvider provider=new DaoAuthenticationProvider(userDetailsService);
       
        provider.setPasswordEncoder(passwordEncoder);
       
        return provider;
    }
    
    

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration configuration) throws Exception {

        return configuration.getAuthenticationManager();
    }
    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
    	CorsConfiguration configuration=new CorsConfiguration();
    	
    	//Allow React frontend (supports port 5173, 5174, 5175 etc)
    	configuration.setAllowedOriginPatterns(Arrays.asList(
    			"http://localhost:*",
    			"http://127.0.0.1:*"));
    	
    	
    	//Allow HTTP methods
    	configuration.setAllowedMethods(
    	Arrays.asList("GET","POST","PUT","PATCH","DELETE","OPTIONS"));
    	
    	//Allow request headers
    	configuration.setAllowedHeaders(Arrays.asList("*"));
    	
    	//Allow session cookies
    	configuration.setAllowCredentials(true);
    	
    	//Cache preflight response
    	configuration.setMaxAge(3600L);
    	
    	UrlBasedCorsConfigurationSource source=new UrlBasedCorsConfigurationSource();
    	source.registerCorsConfiguration("/**", configuration);
    	return source;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http, AuthenticationProvider authenticationProvider)
            throws Exception {

        http
                // Temporary for initial Postman testing.
                // We should enable CSRF protection for the session-based
                // browser application before production deployment.
                .cors(cors ->
                cors.configurationSource(corsConfigurationSource())
                )
                .csrf(csrf -> csrf.disable())
                .authenticationProvider(authenticationProvider)

                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED))

                .authorizeHttpRequests(auth -> auth
                		.requestMatchers("/api/auth/**").permitAll()
                		//All Webhook bulic
                		.requestMatchers("/api/payment/webhook").permitAll()
                		.requestMatchers("/api/catalog/**").permitAll()
                        .requestMatchers("/uploads/products/**").permitAll()
                        .requestMatchers("/api/admin/**").permitAll()
                        
                        //customer Apis
                        .requestMatchers("/api/payment/create-order","/api/payment/verify").hasRole("CUSTOMER")
                        .requestMatchers("/api/customer/**").permitAll()
                        .anyRequest().permitAll());

        return http.build();
    }
}
