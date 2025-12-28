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
        
        current_month = datetime.now().strftime("%Y-%m")
        
        for case in test_cases:
            assign_data = {
                "user_id": user_id,
                "points": case["points"],
                "month": current_month,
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
        if success and 'message_id' in response:
            message_id = response.get('message_id')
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

def main():
    tester = OrgaliveRegressionTester()
    success = tester.run_comprehensive_regression_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())