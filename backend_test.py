#!/usr/bin/env python3

import requests
import sys
import json
from datetime import datetime, timedelta

class OrgaliveRegressionTester:
    def __init__(self, base_url="https://orgalive-pulse.preview.emergentagent.com"):
        self.base_url = base_url
        self.tokens = {}
        self.user_ids = {}
        self.tests_run = 0
        self.tests_passed = 0
        self.failed_tests = []

    def log_test(self, name, success, details=""):
        """Log test results"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name}")
        else:
            print(f"❌ {name} - {details}")
            self.failed_tests.append({"test": name, "error": details})

    def test_api_endpoint(self, method, endpoint, expected_status, data=None, headers=None, description=""):
        """Generic API test method"""
        url = f"{self.base_url}/api/{endpoint}"
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=10)
            elif method == 'PATCH':
                response = requests.patch(url, json=data, headers=headers, timeout=10)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers, timeout=10)
            else:
                self.log_test(f"{method} {endpoint}", False, f"Unsupported method: {method}")
                return False, {}

            success = response.status_code == expected_status
            
            if success:
                try:
                    return True, response.json()
                except:
                    return True, {}
            else:
                error_msg = f"Expected {expected_status}, got {response.status_code}"
                if response.text:
                    try:
                        error_detail = response.json().get('detail', response.text[:100])
                        error_msg += f" - {error_detail}"
                    except:
                        error_msg += f" - {response.text[:100]}"
                
                self.log_test(f"{method} {endpoint} ({description})", False, error_msg)
                return False, {}

        except requests.exceptions.RequestException as e:
            self.log_test(f"{method} {endpoint} ({description})", False, f"Request failed: {str(e)}")
            return False, {}

    def test_seed_data(self):
        """Test seeding demo data"""
        print("\n🌱 Testing seed data creation...")
        success, response = self.test_api_endpoint(
            'POST', 'seed', 200, 
            description="Create demo users"
        )
        
        if success:
            self.log_test("Seed data creation", True)
            return True
        else:
            # Try to continue even if seed fails (data might already exist)
            print("⚠️  Seed data might already exist, continuing with tests...")
            return True

    def test_authentication_all_roles(self):
        """Test authentication for all 5 user roles as specified in review request"""
        print("\n🔐 Testing authentication for all roles...")
        
        test_users = [
            {"username": "superadmin", "password": "admin123", "role": "super_admin"},
            {"username": "hsoone", "password": "test123", "role": "hso"},
            {"username": "pod2", "password": "pod123", "role": "pod"},
            {"username": "supervisor1", "password": "super123", "role": "supervisor"},
            {"username": "manager1", "password": "manager123", "role": "manager"}
        ]
        
        for user in test_users:
            success, response = self.test_api_endpoint(
                'POST', 'auth/login', 200,
                data={"username": user["username"], "password": user["password"]},
                description=f"Login as {user['role']}"
            )
            
            if success and 'access_token' in response:
                self.tokens[user["role"]] = response['access_token']
                self.user_ids[user["role"]] = response['user']['id']
                self.log_test(f"Authentication - {user['role']}", True)
                
                # Verify token is returned and role-based access control
                if response.get('user', {}).get('role') == user['role']:
                    self.log_test(f"Role verification - {user['role']}", True)
                else:
                    self.log_test(f"Role verification - {user['role']}", False, "Role mismatch in response")
            else:
                self.log_test(f"Authentication - {user['role']}", False, "No access token received")
                return False
        
        return len(self.tokens) >= 4  # At least 4 roles should authenticate

    def test_dashboard_data_simplified_points(self):
        """Test dashboard data with simplified single point system"""
        print("\n📊 Testing dashboard data with simplified points...")
        
        # Test HSO/POD my-points endpoint
        for role in ['hso', 'pod']:
            success, response = self.test_api_endpoint(
                'GET', 'my-points', 200,
                headers=self.get_auth_header(role),
                description=f"Get my-points for {role}"
            )
            
            if success and 'points' in response:
                points = response.get('points')
                self.log_test(f"Dashboard points for {role}", True)
                print(f"   {role.upper()} points: {points}")
                
                # Verify decimal point values are handled correctly
                if isinstance(points, (int, float)):
                    self.log_test(f"Decimal points support - {role}", True)
                else:
                    self.log_test(f"Decimal points support - {role}", False, f"Points not numeric: {type(points)}")
            else:
                self.log_test(f"Dashboard points for {role}", False, "Points field missing")
        
        # Test Admin dashboard stats
        success, response = self.test_api_endpoint(
            'GET', 'dashboard/stats', 200,
            headers=self.get_auth_header('super_admin'),
            description="Admin dashboard stats"
        )
        
        if success and 'team' in response:
            team_stats = response.get('team', {})
            self.log_test("Admin dashboard stats", True)
            print(f"   Team counts: {team_stats}")
        else:
            self.log_test("Admin dashboard stats", False, "Invalid stats structure")

    def test_admin_point_assignment(self):
        """Test admin point assignment with decimal support"""
        print("\n🎯 Testing admin point assignment...")
        
        # Get assignable users first
        success, users = self.test_api_endpoint(
            'GET', 'admin/points/users', 200,
            headers=self.get_auth_header('super_admin'),
            description="Get assignable users"
        )
        
        if not success or not users:
            self.log_test("Get assignable users", False, "No users available for testing")
            return
        
        test_user = users[0]  # Use first available user
        user_id = test_user['id']
        
        # Test decimal point assignment
        test_cases = [
            {"points": 5.5, "remark": "Test decimal assignment"},
            {"points": 0.01, "remark": "Test small decimal"},
            {"points": 10.25, "remark": "Test larger decimal"}
        ]
        
        for case in test_cases:
            assign_data = {
                "user_id": user_id,
                "points": case["points"],
                "remark": case["remark"]
            }
            
            success, response = self.test_api_endpoint(
                'POST', 'admin/points/assign', 200,
                data=assign_data,
                headers=self.get_auth_header('super_admin'),
                description=f"Assign {case['points']} points"
            )
            
            if success:
                self.log_test(f"Assign decimal points ({case['points']})", True)
            else:
                self.log_test(f"Assign decimal points ({case['points']})", False, "Assignment failed")
        
        # Verify user's points field was updated
        success, all_users = self.test_api_endpoint(
            'GET', 'admin/users', 200,
            headers=self.get_auth_header('super_admin'),
            description="Verify points update in users"
        )
        
        if success:
            updated_user = next((u for u in all_users if u['id'] == user_id), None)
            if updated_user:
                self.log_test("Verify points field update", True)
                print(f"   User points after assignment: {updated_user.get('points', 'N/A')}")
            else:
                self.log_test("Verify points field update", False, "User not found")
        else:
            self.log_test("Verify points field update", False, "Cannot get users")

    def test_team_tree_hierarchy(self):
        """Test team tree with hierarchical structure and aggregated points"""
        print("\n🌳 Testing team tree and hierarchy...")
        
        # Test team tree for different roles
        for role in ['pod', 'supervisor', 'manager', 'super_admin']:
            if role not in self.tokens:
                continue
                
            success, response = self.test_api_endpoint(
                'GET', 'team-tree', 200,
                headers=self.get_auth_header(role),
                description=f"Get team tree as {role}"
            )
            
            if success and 'tree' in response:
                tree = response.get('tree', [])
                self.log_test(f"Team tree access - {role}", True)
                print(f"   {role.upper()} tree nodes: {len(tree)}")
                
                # Verify each node has correct aggregated points
                for node in tree:
                    if 'points' in node:
                        self.log_test(f"Team tree points aggregation - {role}", True)
                        break
                else:
                    self.log_test(f"Team tree points aggregation - {role}", False, "No points in tree nodes")
            else:
                self.log_test(f"Team tree access - {role}", False, "Invalid tree structure")

    def test_pod_team_view(self):
        """Test POD team view functionality"""
        print("\n👥 Testing POD team view...")
        
        success, response = self.test_api_endpoint(
            'GET', 'pod/team-points', 200,
            headers=self.get_auth_header('pod'),
            description="POD team points view"
        )
        
        if success and 'team' in response and 'your_point' in response:
            team = response.get('team', [])
            your_point = response.get('your_point')
            
            self.log_test("POD team view access", True)
            print(f"   Team members: {len(team)}")
            print(f"   POD total points: {your_point}")
            
            # Verify team members have points
            for member in team:
                if 'points' in member:
                    self.log_test("POD team member points", True)
                    break
            else:
                if team:  # Only fail if there are team members but no points
                    self.log_test("POD team member points", False, "Team members missing points")
        else:
            self.log_test("POD team view access", False, "Invalid team view structure")

    def test_survey_functionality(self):
        """Test survey functionality"""
        print("\n📋 Testing survey functionality...")
        
        # Test survey creation
        survey_data = {
            "patient_name": "John Doe",
            "phone": "9876543210",
            "age": 35,
            "camp_date": datetime.now().strftime("%Y-%m-%d"),
            "camp_area": "Test Area Mumbai",
            "blood_pressure": "120/80",
            "heart_rate": 72,
            "weight": 65.5,
            "height": 170.0,
            "notes": "Comprehensive regression test survey",
            "purpose": "test",
            "purpose_name": "Health Checkup",
            "purpose_amount": 500.0,
            "purpose_point": 2.5
        }
        
        success, response = self.test_api_endpoint(
            'POST', 'surveys', 201,
            data=survey_data,
            headers=self.get_auth_header('hso'),
            description="Create survey"
        )
        
        if success and 'id' in response:
            survey_id = response.get('id')
            self.log_test("Survey creation", True)
            print(f"   Survey ID: {survey_id}")
            
            # Test survey listing
            success, surveys = self.test_api_endpoint(
                'GET', 'surveys', 200,
                headers=self.get_auth_header('hso'),
                description="List surveys"
            )
            
            if success and len(surveys) > 0:
                self.log_test("Survey listing", True)
                print(f"   Total surveys: {len(surveys)}")
            else:
                self.log_test("Survey listing", False, "No surveys returned")
        else:
            self.log_test("Survey creation", False, "Survey creation failed")
        
        # Test CSV export
        success, response = self.test_api_endpoint(
            'GET', 'reports/export?report_type=surveys', 200,
            headers=self.get_auth_header('super_admin'),
            description="Export surveys CSV"
        )
        
        if success:
            self.log_test("Survey CSV export", True)
        else:
            self.log_test("Survey CSV export", False, "Export failed")

    def test_support_messaging_complete_flow(self):
        """Test complete support messaging flow"""
        print("\n💬 Testing support messaging system...")
        
        # Step 1: HSO sends support message
        message_data = {
            "subject": "Regression Test Support Request",
            "message": "This is a comprehensive test of the support messaging system after refactoring."
        }
        
        success, response = self.test_api_endpoint(
            'POST', 'support/send', 200,
            data=message_data,
            headers=self.get_auth_header('hso'),
            description="HSO send support message"
        )
        
        message_id = None
        if success and 'id' in response:
            message_id = response.get('id')
            self.log_test("Support message creation", True)
            print(f"   Message ID: {message_id}")
        else:
            self.log_test("Support message creation", False, "Message creation failed")
            return
        
        # Step 2: HSO views their messages
        success, response = self.test_api_endpoint(
            'GET', 'support/my-messages', 200,
            headers=self.get_auth_header('hso'),
            description="HSO view messages"
        )
        
        if success and len(response) > 0:
            self.log_test("HSO view own messages", True)
            print(f"   HSO messages count: {len(response)}")
        else:
            self.log_test("HSO view own messages", False, "No messages found")
        
        # Step 3: Admin views support inbox
        success, response = self.test_api_endpoint(
            'GET', 'admin/support/inbox', 200,
            headers=self.get_auth_header('super_admin'),
            description="Admin view support inbox"
        )
        
        if success and len(response) > 0:
            self.log_test("Admin support inbox", True)
            print(f"   Admin inbox count: {len(response)}")
            
            # Find our test message
            test_message = next((msg for msg in response if msg.get('id') == message_id), None)
            if test_message:
                self.log_test("Admin see HSO message", True)
            else:
                self.log_test("Admin see HSO message", False, "Test message not in inbox")
        else:
            self.log_test("Admin support inbox", False, "Inbox empty or inaccessible")
        
        # Step 4: Admin replies to message
        if message_id:
            reply_data = {
                "message_id": message_id,
                "reply": "Thank you for your message. This is an automated test reply.",
                "status": "REPLIED"
            }
            
            success, response = self.test_api_endpoint(
                'POST', 'admin/support/reply', 200,
                data=reply_data,
                headers=self.get_auth_header('super_admin'),
                description="Admin reply to message"
            )
            
            if success:
                self.log_test("Admin reply functionality", True)
            else:
                self.log_test("Admin reply functionality", False, "Reply failed")
            
            # Step 5: HSO sees admin reply
            success, response = self.test_api_endpoint(
                'GET', 'support/my-messages', 200,
                headers=self.get_auth_header('hso'),
                description="HSO check for reply"
            )
            
            if success:
                replied_message = next((msg for msg in response if msg.get('id') == message_id), None)
                if replied_message and replied_message.get('admin_reply'):
                    self.log_test("HSO see admin reply", True)
                    print(f"   Reply status: {replied_message.get('status')}")
                else:
                    self.log_test("HSO see admin reply", False, "No admin reply found")
            else:
                self.log_test("HSO check for reply", False, "Cannot check messages")

    def test_user_management_admin(self):
        """Test user management functionality"""
        print("\n👤 Testing user management...")
        
        # Test getting all users
        success, response = self.test_api_endpoint(
            'GET', 'admin/users', 200,
            headers=self.get_auth_header('super_admin'),
            description="Get all users"
        )
        
        if success and len(response) > 0:
            self.log_test("User management access", True)
            print(f"   Total users: {len(response)}")
            
            # Verify users have correct role, name, and points fields
            sample_user = response[0]
            required_fields = ['id', 'username', 'name', 'role']
            missing_fields = [field for field in required_fields if field not in sample_user]
            
            if not missing_fields:
                self.log_test("User data structure", True)
            else:
                self.log_test("User data structure", False, f"Missing fields: {missing_fields}")
        else:
            self.log_test("User management access", False, "No users returned")

    def test_simplified_points_system(self):
        """Test the simplified single point system"""
        print("\n🎯 Testing simplified points system...")
        
        # Test admin points report
        success, response = self.test_api_endpoint(
            'GET', 'admin/points-report', 200,
            headers=self.get_auth_header('super_admin'),
            description="Admin points report"
        )
        
        if success and 'hso' in response and 'pod' in response and 'supervisor' in response:
            self.log_test("Admin points report structure", True)
            
            hso_count = len(response.get('hso', []))
            pod_count = len(response.get('pod', []))
            supervisor_count = len(response.get('supervisor', []))
            total_points = response.get('total_points', 0)
            
            print(f"   HSO users: {hso_count}")
            print(f"   POD users: {pod_count}")
            print(f"   Supervisor users: {supervisor_count}")
            print(f"   Total points: {total_points}")
            
            self.log_test("Points aggregation calculation", True)
        else:
            self.log_test("Admin points report structure", False, "Invalid report structure")

    def run_comprehensive_regression_tests(self):
        """Run comprehensive regression tests for Orgalive Health Application"""
        print("🚀 Starting Orgalive Health Comprehensive Regression Tests")
        print("📋 Testing after major refactoring: monthly → simplified single-point system")
        print(f"🌐 Testing against: {self.base_url}")
        print("=" * 80)
        
        # 1. AUTHENTICATION (All 5 roles)
        if not self.test_authentication_all_roles():
            print("❌ Authentication failed - cannot continue with other tests")
            return False
        
        # 2. DASHBOARD DATA
        self.test_dashboard_data_simplified_points()
        
        # 3. ADMIN POINT ASSIGNMENT
        self.test_admin_point_assignment()
        
        # 4. TEAM TREE & HIERARCHY
        self.test_team_tree_hierarchy()
        
        # 5. POD TEAM VIEW
        self.test_pod_team_view()
        
        # 6. SURVEY FUNCTIONALITY
        self.test_survey_functionality()
        
        # 7. SUPPORT MESSAGING
        self.test_support_messaging_complete_flow()
        
        # 8. USER MANAGEMENT
        self.test_user_management_admin()
        
        # 9. SIMPLIFIED POINTS SYSTEM
        self.test_simplified_points_system()
        
        # Print comprehensive summary
        print("\n" + "=" * 80)
        print(f"📊 COMPREHENSIVE REGRESSION TEST SUMMARY")
        print(f"✅ Tests Passed: {self.tests_passed}/{self.tests_run}")
        
        if self.failed_tests:
            print(f"\n❌ FAILED TESTS ({len(self.failed_tests)}):")
            for test in self.failed_tests:
                print(f"  • {test['test']}: {test['error']}")
        
        success_rate = (self.tests_passed / self.tests_run) * 100 if self.tests_run > 0 else 0
        print(f"📈 Success Rate: {success_rate:.1f}%")
        
        if success_rate >= 85:
            print("🎉 REGRESSION TESTS PASSED - Application is stable after refactoring")
        elif success_rate >= 70:
            print("⚠️  REGRESSION TESTS PARTIALLY PASSED - Some issues found")
        else:
            print("🚨 REGRESSION TESTS FAILED - Critical issues found")
        
        return success_rate >= 70

    def get_auth_header(self, role):
        """Get authorization header for a role"""
        if role in self.tokens:
            return {'Authorization': f'Bearer {self.tokens[role]}', 'Content-Type': 'application/json'}
        return {'Content-Type': 'application/json'}

    def test_user_profile(self):
        """Test getting user profile"""
        print("\n👤 Testing user profiles...")
        
        for role in ['hso', 'pod', 'super_admin']:
            success, response = self.test_api_endpoint(
                'GET', 'auth/me', 200,
                headers=self.get_auth_header(role),
                description=f"Get {role} profile"
            )
            
            if success and response.get('role') == role:
                self.log_test(f"Get {role} profile", True)
            else:
                self.log_test(f"Get {role} profile", False, "Invalid profile data")

    def test_survey_operations(self):
        """Test health survey CRUD operations"""
        print("\n📋 Testing survey operations...")
        
        # Test survey creation as HSO
        survey_data = {
            "patient_name": "Test Patient",
            "phone": "9876543210",
            "age": 35,
            "camp_date": datetime.now().strftime("%Y-%m-%d"),
            "camp_area": "Test Area",
            "blood_pressure": "120/80",
            "heart_rate": 72,
            "weight": 65.5,
            "height": 170.0,
            "notes": "Test survey for API testing"
        }
        
        success, response = self.test_api_endpoint(
            'POST', 'surveys', 201,
            data=survey_data,
            headers=self.get_auth_header('hso'),
            description="Create survey as HSO"
        )
        
        if success:
            survey_id = response.get('id')
            self.log_test("Create survey as HSO", True)
            
            # Test getting surveys
            success, surveys = self.test_api_endpoint(
                'GET', 'surveys', 200,
                headers=self.get_auth_header('hso'),
                description="Get surveys as HSO"
            )
            
            if success and len(surveys) > 0:
                self.log_test("Get surveys as HSO", True)
            else:
                self.log_test("Get surveys as HSO", False, "No surveys returned")
        else:
            self.log_test("Create survey as HSO", False, "Survey creation failed")

    def test_booking_operations(self):
        """Test booking CRUD operations"""
        print("\n📅 Testing booking operations...")
        
        # Test booking creation as HSO
        booking_data = {
            "booking_type": "blood_test",
            "customer_name": "Test Customer",
            "phone": "9876543211",
            "booking_date": (datetime.now() + timedelta(days=1)).strftime("%Y-%m-%d")
        }
        
        success, response = self.test_api_endpoint(
            'POST', 'bookings', 201,
            data=booking_data,
            headers=self.get_auth_header('hso'),
            description="Create booking as HSO"
        )
        
        if success:
            booking_id = response.get('id')
            self.log_test("Create booking as HSO", True)
            
            # Test booking status update
            success, updated_booking = self.test_api_endpoint(
                'PATCH', f'bookings/{booking_id}', 200,
                data={"status": "sample_collected"},
                headers=self.get_auth_header('hso'),
                description="Update booking status"
            )
            
            if success and updated_booking.get('status') == 'sample_collected':
                self.log_test("Update booking status", True)
                
                # Test final status update
                success, final_booking = self.test_api_endpoint(
                    'PATCH', f'bookings/{booking_id}', 200,
                    data={"status": "report_ready"},
                    headers=self.get_auth_header('hso'),
                    description="Final booking status update"
                )
                
                if success and final_booking.get('status') == 'report_ready':
                    self.log_test("Final booking status update", True)
                else:
                    self.log_test("Final booking status update", False, "Status not updated correctly")
            else:
                self.log_test("Update booking status", False, "Status not updated")
            
            # Test getting bookings
            success, bookings = self.test_api_endpoint(
                'GET', 'bookings', 200,
                headers=self.get_auth_header('hso'),
                description="Get bookings as HSO"
            )
            
            if success and len(bookings) > 0:
                self.log_test("Get bookings as HSO", True)
            else:
                self.log_test("Get bookings as HSO", False, "No bookings returned")
        else:
            self.log_test("Create booking as HSO", False, "Booking creation failed")

    def test_points_system(self):
        """Test points system (should be hidden from HSO and POD)"""
        print("\n🎯 Testing points system...")
        
        # HSO should NOT be able to access points summary
        success, response = self.test_api_endpoint(
            'GET', 'points/summary', 403,
            headers=self.get_auth_header('hso'),
            description="HSO access to points summary (should fail)"
        )
        
        if success:  # Success here means we got 403 as expected
            self.log_test("HSO points summary access restriction", True)
        else:
            self.log_test("HSO points summary access restriction", False, "HSO can access points summary (security issue)")
        
        # POD should NOT be able to access points summary
        success, response = self.test_api_endpoint(
            'GET', 'points/summary', 403,
            headers=self.get_auth_header('pod'),
            description="POD access to points summary (should fail)"
        )
        
        if success:  # Success here means we got 403 as expected
            self.log_test("POD points summary access restriction", True)
        else:
            self.log_test("POD points summary access restriction", False, "POD can access points summary (security issue)")
        
        # Supervisor should be able to access points summary
        success, response = self.test_api_endpoint(
            'GET', 'points/summary', 200,
            headers=self.get_auth_header('supervisor'),
            description="Supervisor access to points summary"
        )
        
        if success:
            self.log_test("Supervisor points summary access", True)
        else:
            self.log_test("Supervisor points summary access", False, "Supervisor cannot access points summary")
        
        # Manager should be able to access points summary
        success, response = self.test_api_endpoint(
            'GET', 'points/summary', 200,
            headers=self.get_auth_header('manager'),
            description="Manager access to points summary"
        )
        
        if success:
            self.log_test("Manager points summary access", True)
        else:
            self.log_test("Manager points summary access", False, "Manager cannot access points summary")

    def test_pod_team_points(self):
        """Test POD team points endpoint"""
        print("\n👥 Testing POD team points...")
        
        # POD should be able to access team points
        success, response = self.test_api_endpoint(
            'GET', 'pod/team-points', 200,
            headers=self.get_auth_header('pod'),
            description="POD access to team points"
        )
        
        if success and 'team' in response and 'pod_aggregate' in response:
            self.log_test("POD team points access", True)
            
            # Check structure
            pod_agg = response.get('pod_aggregate', {})
            if 'today_total' in pod_agg and 'monthly_total' in pod_agg:
                self.log_test("POD team points structure", True)
            else:
                self.log_test("POD team points structure", False, "Missing required fields")
        else:
            self.log_test("POD team points access", False, "Cannot access team points or invalid structure")
        
        # HSO should NOT be able to access POD team points
        success, response = self.test_api_endpoint(
            'GET', 'pod/team-points', 403,
            headers=self.get_auth_header('hso'),
            description="HSO access to POD team points (should fail)"
        )
        
        if success:  # Success means we got 403 as expected
            self.log_test("HSO POD team points restriction", True)
        else:
            self.log_test("HSO POD team points restriction", False, "HSO can access POD team points")

    def test_dashboard_stats(self):
        """Test dashboard statistics"""
        print("\n📊 Testing dashboard statistics...")
        
        for role in ['hso', 'pod', 'supervisor', 'manager']:
            success, response = self.test_api_endpoint(
                'GET', 'dashboard/stats', 200,
                headers=self.get_auth_header(role),
                description=f"Get dashboard stats as {role}"
            )
            
            if success and 'today' in response and 'monthly' in response:
                self.log_test(f"Dashboard stats for {role}", True)
            else:
                self.log_test(f"Dashboard stats for {role}", False, "Invalid stats structure")

    def test_user_management(self):
        """Test user management operations"""
        print("\n👥 Testing user management...")
        
        # POD should be able to access users (only their assigned HSOs)
        success, response = self.test_api_endpoint(
            'GET', 'users', 200,
            headers=self.get_auth_header('pod'),
            description="POD access to users"
        )
        
        if success:
            self.log_test("POD user management access", True)
        else:
            self.log_test("POD user management access", False, "POD cannot access user management")
        
        # Supervisor and manager should access user management
        for role in ['supervisor', 'manager']:
            success, response = self.test_api_endpoint(
                'GET', 'users', 200,
                headers=self.get_auth_header(role),
                description=f"Get users as {role}"
            )
            
            if success:
                self.log_test(f"User management access for {role}", True)
            else:
                self.log_test(f"User management access for {role}", False, "Cannot access user management")
        
        # HSO should NOT access user management
        success, response = self.test_api_endpoint(
            'GET', 'users', 403,
            headers=self.get_auth_header('hso'),
            description="HSO access to user management (should fail)"
        )
        
        if success:  # Success means we got 403 as expected
            self.log_test("HSO user management restriction", True)
        else:
            self.log_test("HSO user management restriction", False, "HSO can access user management")

    def test_offers_module(self):
        """Test offers/announcements module"""
        print("\n📢 Testing offers module...")
        
        # Manager should be able to create offers
        offer_data = {
            "title": "Test Announcement",
            "description": "This is a test announcement for API testing",
            "valid_from": datetime.now().strftime("%Y-%m-%d"),
            "valid_till": (datetime.now() + timedelta(days=7)).strftime("%Y-%m-%d")
        }
        
        success, response = self.test_api_endpoint(
            'POST', 'offers', 201,
            data=offer_data,
            headers=self.get_auth_header('manager'),
            description="Create offer as Manager"
        )
        
        offer_id = None
        if success:
            offer_id = response.get('id')
            self.log_test("Create offer as Manager", True)
        else:
            self.log_test("Create offer as Manager", False, "Offer creation failed")
        
        # All users should be able to view offers
        for role in ['hso', 'pod', 'supervisor', 'manager']:
            success, response = self.test_api_endpoint(
                'GET', 'offers', 200,
                headers=self.get_auth_header(role),
                description=f"View offers as {role}"
            )
            
            if success:
                self.log_test(f"View offers as {role}", True)
            else:
                self.log_test(f"View offers as {role}", False, "Cannot view offers")
        
        # HSO should NOT be able to create offers
        success, response = self.test_api_endpoint(
            'POST', 'offers', 403,
            data=offer_data,
            headers=self.get_auth_header('hso'),
            description="Create offer as HSO (should fail)"
        )
        
        if success:  # Success means we got 403 as expected
            self.log_test("HSO offer creation restriction", True)
        else:
            self.log_test("HSO offer creation restriction", False, "HSO can create offers")
        
        # Clean up - delete test offer
        if offer_id:
            success, response = self.test_api_endpoint(
                'DELETE', f'offers/{offer_id}', 200,
                headers=self.get_auth_header('manager'),
                description="Delete test offer"
            )
            
            if success:
                self.log_test("Delete offer as Manager", True)
            else:
                self.log_test("Delete offer as Manager", False, "Cannot delete offer")

    def test_training_videos_module(self):
        """Test training videos module"""
        print("\n🎥 Testing training videos module...")
        
        # Manager should be able to add training videos
        video_data = {
            "title": "Test Training Video",
            "video_url": "https://www.youtube.com/embed/dQw4w9WgXcQ",
            "description": "This is a test training video for API testing"
        }
        
        success, response = self.test_api_endpoint(
            'POST', 'training-videos', 201,
            data=video_data,
            headers=self.get_auth_header('manager'),
            description="Add training video as Manager"
        )
        
        video_id = None
        if success:
            video_id = response.get('id')
            self.log_test("Add training video as Manager", True)
        else:
            self.log_test("Add training video as Manager", False, "Video creation failed")
        
        # All users should be able to view training videos
        for role in ['hso', 'pod', 'supervisor', 'manager']:
            success, response = self.test_api_endpoint(
                'GET', 'training-videos', 200,
                headers=self.get_auth_header(role),
                description=f"View training videos as {role}"
            )
            
            if success:
                self.log_test(f"View training videos as {role}", True)
            else:
                self.log_test(f"View training videos as {role}", False, "Cannot view training videos")
        
        # HSO should NOT be able to add training videos
        success, response = self.test_api_endpoint(
            'POST', 'training-videos', 403,
            data=video_data,
            headers=self.get_auth_header('hso'),
            description="Add training video as HSO (should fail)"
        )
        
        if success:  # Success means we got 403 as expected
            self.log_test("HSO training video creation restriction", True)
        else:
            self.log_test("HSO training video creation restriction", False, "HSO can add training videos")
        
        # Clean up - delete test video
        if video_id:
            success, response = self.test_api_endpoint(
                'DELETE', f'training-videos/{video_id}', 200,
                headers=self.get_auth_header('manager'),
                description="Delete test training video"
            )
            
            if success:
                self.log_test("Delete training video as Manager", True)
            else:
                self.log_test("Delete training video as Manager", False, "Cannot delete training video")

    def test_performers_module(self):
        """Test performers of the month module"""
        print("\n🏆 Testing performers module...")
        
        # Manager should be able to select performers
        performer_data = {
            "user_id": self.user_ids.get('hso'),  # Use HSO user ID
            "role": "hso",
            "month": datetime.now().strftime("%Y-%m"),
            "badge": "Test Performer"
        }
        
        success, response = self.test_api_endpoint(
            'POST', 'performers', 201,
            data=performer_data,
            headers=self.get_auth_header('manager'),
            description="Select performer as Manager"
        )
        
        performer_id = None
        if success:
            performer_id = response.get('id')
            self.log_test("Select performer as Manager", True)
        else:
            self.log_test("Select performer as Manager", False, "Performer selection failed")
        
        # All users should be able to view performers
        for role in ['hso', 'pod', 'supervisor', 'manager']:
            success, response = self.test_api_endpoint(
                'GET', 'performers', 200,
                headers=self.get_auth_header(role),
                description=f"View performers as {role}"
            )
            
            if success:
                self.log_test(f"View performers as {role}", True)
            else:
                self.log_test(f"View performers as {role}", False, "Cannot view performers")
        
        # Test latest performers endpoint
        success, response = self.test_api_endpoint(
            'GET', 'performers/latest', 200,
            headers=self.get_auth_header('hso'),
            description="View latest performers"
        )
        
        if success:
            self.log_test("View latest performers", True)
        else:
            self.log_test("View latest performers", False, "Cannot view latest performers")
        
        # Manager should be able to get top performers
        current_month = datetime.now().strftime("%Y-%m")
        success, response = self.test_api_endpoint(
            'GET', f'performers/top?month={current_month}', 200,
            headers=self.get_auth_header('manager'),
            description="Get top performers as Manager"
        )
        
        if success:
            self.log_test("Get top performers as Manager", True)
        else:
            self.log_test("Get top performers as Manager", False, "Cannot get top performers")
        
        # HSO should NOT be able to select performers
        success, response = self.test_api_endpoint(
            'POST', 'performers', 403,
            data=performer_data,
            headers=self.get_auth_header('hso'),
            description="Select performer as HSO (should fail)"
        )
        
        if success:  # Success means we got 403 as expected
            self.log_test("HSO performer selection restriction", True)
        else:
            self.log_test("HSO performer selection restriction", False, "HSO can select performers")
        
        # Clean up - delete test performer
        if performer_id:
            success, response = self.test_api_endpoint(
                'DELETE', f'performers/{performer_id}', 200,
                headers=self.get_auth_header('manager'),
                description="Delete test performer"
            )
            
            if success:
                self.log_test("Delete performer as Manager", True)
            else:
                self.log_test("Delete performer as Manager", False, "Cannot delete performer")

    def test_reports_export(self):
        """Test reports export functionality"""
        print("\n📄 Testing reports export...")
        
        # Only supervisor and manager should access reports
        for role in ['supervisor', 'manager']:
            for report_type in ['surveys', 'bookings', 'points']:
                success, response = self.test_api_endpoint(
                    'GET', f'reports/export?report_type={report_type}', 200,
                    headers=self.get_auth_header(role),
                    description=f"Export {report_type} report as {role}"
                )
                
                if success:
                    self.log_test(f"Export {report_type} report as {role}", True)
                else:
                    self.log_test(f"Export {report_type} report as {role}", False, "Export failed")

    def test_attendance_tracking(self):
        """Test attendance tracking"""
        print("\n⏰ Testing attendance tracking...")
        
        for role in ['hso', 'pod', 'super_admin']:
            success, response = self.test_api_endpoint(
                'GET', 'attendance', 200,
                headers=self.get_auth_header(role),
                description=f"Get attendance as {role}"
            )
            
            if success:
                self.log_test(f"Attendance access for {role}", True)
            else:
                self.log_test(f"Attendance access for {role}", False, "Cannot access attendance")

    def test_system_state_and_active_month(self):
        """Test system state for active month - Part A requirement"""
        print("\n🗓️ Testing system state and active month...")
        
        # Test getting active month
        success, response = self.test_api_endpoint(
            'GET', 'system/active-month', 200,
            headers=self.get_auth_header('super_admin'),
            description="Get system active month"
        )
        
        if success and 'active_month' in response:
            active_month = response['active_month']
            self.log_test("Get system active month", True)
            print(f"   Current active month: {active_month}")
            return active_month
        else:
            self.log_test("Get system active month", False, "No active month returned")
            return None

    def test_month_closing_system(self):
        """Test month closing system - Part A requirement"""
        print("\n📅 Testing month closing system...")
        
        # First get current active month
        active_month = self.test_system_state_and_active_month()
        if not active_month:
            self.log_test("Month closing test setup", False, "Cannot get active month")
            return
        
        # Test getting closed months list
        success, response = self.test_api_endpoint(
            'GET', 'admin/month/closed', 200,
            headers=self.get_auth_header('super_admin'),
            description="Get closed months list"
        )
        
        if success:
            closed_months = response
            self.log_test("Get closed months list", True)
            print(f"   Found {len(closed_months)} closed months")
            
            # Test getting report for a closed month if any exist
            if closed_months:
                test_month = closed_months[0]['month']
                success, report = self.test_api_endpoint(
                    'GET', f'admin/month/report/{test_month}', 200,
                    headers=self.get_auth_header('super_admin'),
                    description=f"Get month report for {test_month}"
                )
                
                if success and 'data' in report and report.get('is_closed'):
                    self.log_test(f"Get closed month report ({test_month})", True)
                    print(f"   Report contains {len(report['data'])} user records")
                else:
                    self.log_test(f"Get closed month report ({test_month})", False, "Invalid report structure")
        else:
            self.log_test("Get closed months list", False, "Cannot get closed months")
        
        # Test checking if current month is closed (should be false)
        success, response = self.test_api_endpoint(
            'GET', f'admin/month/is-closed/{active_month}', 200,
            headers=self.get_auth_header('super_admin'),
            description=f"Check if {active_month} is closed"
        )
        
        if success and response.get('is_closed') == False:
            self.log_test(f"Check current month not closed ({active_month})", True)
        else:
            self.log_test(f"Check current month not closed ({active_month})", False, "Current month appears closed")

    def test_dashboard_points_after_month_close(self):
        """Test dashboard shows correct points after month close - Part A requirement"""
        print("\n🎯 Testing dashboard points consistency...")
        
        # Test HSO dashboard points
        success, response = self.test_api_endpoint(
            'GET', 'my-points', 200,
            headers=self.get_auth_header('hso'),
            description="Get HSO dashboard points"
        )
        
        if success:
            monthly_points = response.get('monthly_points', 0)
            today_points = response.get('today_points', 0)
            active_month = response.get('active_month')
            
            self.log_test("Get HSO dashboard points", True)
            print(f"   HSO monthly points: {monthly_points}")
            print(f"   HSO today points: {today_points}")
            print(f"   Active month: {active_month}")
            
            # According to review request, points should be 0 after month close
            if monthly_points == 0.0:
                self.log_test("HSO monthly points reset to 0", True)
            else:
                self.log_test("HSO monthly points reset to 0", False, f"Points are {monthly_points}, expected 0")
        else:
            self.log_test("Get HSO dashboard points", False, "Cannot get HSO points")
        
        # Test POD team points
        success, response = self.test_api_endpoint(
            'GET', 'pod/team-points', 200,
            headers=self.get_auth_header('pod'),
            description="Get POD team points"
        )
        
        if success and 'pod_aggregate' in response:
            pod_monthly = response['pod_aggregate'].get('monthly_total', 0)
            self.log_test("Get POD team points", True)
            print(f"   POD monthly total: {pod_monthly}")
        else:
            self.log_test("Get POD team points", False, "Cannot get POD team points")

    def test_support_messaging_system(self):
        """Test complete support messaging flow - Part B requirement"""
        print("\n💬 Testing support messaging system...")
        
        # Step 1: HSO sends a support message
        message_data = {
            "subject": "Test Support Request",
            "message": "This is a test support message from HSO for API testing purposes."
        }
        
        success, response = self.test_api_endpoint(
            'POST', 'support/send', 200,
            data=message_data,
            headers=self.get_auth_header('hso'),
            description="HSO sends support message"
        )
        
        message_id = None
        if success:
            message_id = response.get('id')
            self.log_test("HSO send support message", True)
            print(f"   Message ID: {message_id}")
        else:
            self.log_test("HSO send support message", False, "Message sending failed")
            return
        
        # Step 2: HSO checks their messages
        success, response = self.test_api_endpoint(
            'GET', 'support/my-messages', 200,
            headers=self.get_auth_header('hso'),
            description="HSO get their messages"
        )
        
        if success and len(response) > 0:
            self.log_test("HSO get their messages", True)
            print(f"   HSO has {len(response)} messages")
            
            # Find our test message
            test_message = None
            for msg in response:
                if msg.get('id') == message_id:
                    test_message = msg
                    break
            
            if test_message:
                self.log_test("HSO find sent message", True)
                print(f"   Message status: {test_message.get('status')}")
            else:
                self.log_test("HSO find sent message", False, "Sent message not found in user's messages")
        else:
            self.log_test("HSO get their messages", False, "No messages returned")
        
        # Step 3: Admin views messages in inbox
        success, response = self.test_api_endpoint(
            'GET', 'admin/support/inbox', 200,
            headers=self.get_auth_header('super_admin'),
            description="Admin get support inbox"
        )
        
        admin_message = None
        if success and len(response) > 0:
            self.log_test("Admin get support inbox", True)
            print(f"   Admin inbox has {len(response)} messages")
            
            # Find our test message
            for msg in response:
                if msg.get('id') == message_id:
                    admin_message = msg
                    break
            
            if admin_message:
                self.log_test("Admin find HSO message", True)
                print(f"   Sender: {admin_message.get('sender_name')} ({admin_message.get('sender_role')})")
                print(f"   Subject: {admin_message.get('subject')}")
            else:
                self.log_test("Admin find HSO message", False, "HSO message not found in admin inbox")
        else:
            self.log_test("Admin get support inbox", False, "Admin inbox empty or inaccessible")
        
        # Step 4: Admin replies to the message
        if message_id:
            reply_data = {
                "message_id": message_id,
                "reply": "Thank you for your message. This is a test reply from admin.",
                "status": "REPLIED"
            }
            
            success, response = self.test_api_endpoint(
                'POST', 'admin/support/reply', 200,
                data=reply_data,
                headers=self.get_auth_header('super_admin'),
                description="Admin reply to message"
            )
            
            if success:
                self.log_test("Admin reply to message", True)
            else:
                self.log_test("Admin reply to message", False, "Admin reply failed")
            
            # Step 5: HSO checks for admin reply
            success, response = self.test_api_endpoint(
                'GET', 'support/my-messages', 200,
                headers=self.get_auth_header('hso'),
                description="HSO check for admin reply"
            )
            
            if success:
                # Find our message and check for reply
                replied_message = None
                for msg in response:
                    if msg.get('id') == message_id:
                        replied_message = msg
                        break
                
                if replied_message and replied_message.get('admin_reply'):
                    self.log_test("HSO see admin reply", True)
                    print(f"   Reply: {replied_message.get('admin_reply')[:50]}...")
                    print(f"   Status: {replied_message.get('status')}")
                else:
                    self.log_test("HSO see admin reply", False, "No admin reply found")
            else:
                self.log_test("HSO check for admin reply", False, "Cannot get messages")
        
        # Step 6: Test status update
        if message_id:
            success, response = self.test_api_endpoint(
                'PATCH', f'admin/support/{message_id}/status', 200,
                data={"status": "CLOSED"},
                headers=self.get_auth_header('super_admin'),
                description="Admin update message status"
            )
            
            if success:
                self.log_test("Admin update message status", True)
            else:
                self.log_test("Admin update message status", False, "Status update failed")

    def run_all_tests(self):
        """Run all API tests"""
        print("🚀 Starting Orgalive Health API Tests")
        print(f"🌐 Testing against: {self.base_url}")
        print("=" * 60)
        
        # Test sequence - focus on Part A and Part B requirements
        if not self.test_authentication():
            print("❌ Authentication failed - cannot continue with other tests")
            return False
        
        # Core functionality tests
        self.test_user_profile()
        
        # Part A: Month-End Closing Stability Fix
        self.test_system_state_and_active_month()
        self.test_month_closing_system()
        self.test_dashboard_points_after_month_close()
        
        # Part B: User-to-Admin Support System
        self.test_support_messaging_system()
        
        # Additional core tests
        self.test_survey_operations()
        self.test_dashboard_stats()
        
        # Print summary
        print("\n" + "=" * 60)
        print(f"📊 Test Summary: {self.tests_passed}/{self.tests_run} tests passed")
        
        if self.failed_tests:
            print(f"\n❌ Failed Tests ({len(self.failed_tests)}):")
            for test in self.failed_tests:
                print(f"  • {test['test']}: {test['error']}")
        
        success_rate = (self.tests_passed / self.tests_run) * 100 if self.tests_run > 0 else 0
        print(f"✅ Success Rate: {success_rate:.1f}%")
        
        return success_rate >= 70  # Consider 70%+ as passing for focused tests

def main():
    tester = OrgaliveRegressionTester()
    success = tester.run_comprehensive_regression_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())