import 'package:flutter_test/flutter_test.dart';
import 'package:appp/main.dart';

void main() {
  testWidgets('App smoke test', (WidgetTester tester) async {
    await tester.pumpWidget(const CampusSentinelApp());
    expect(find.text('Campus Sentinel'), findsOneWidget);
  });
}
