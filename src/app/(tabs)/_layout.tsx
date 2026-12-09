import { Link, Tabs } from 'expo-router';
import { Pressable, Text } from 'react-native';

import { colors } from '../../components/theme';

function TabIcon({ emoji, focused }: { emoji: string; focused: boolean }) {
  return <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.5 }}>{emoji}</Text>;
}

function AccountButton() {
  return (
    <Link href="/account" asChild>
      <Pressable hitSlop={12} style={{ paddingHorizontal: 16 }}>
        <Text style={{ fontSize: 20 }}>👤</Text>
      </Pressable>
    </Link>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: colors.primaryText,
        tabBarActiveTintColor: colors.primary,
        headerRight: () => <AccountButton />,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Eventos', tabBarIcon: ({ focused }) => <TabIcon emoji="📅" focused={focused} /> }}
      />
      <Tabs.Screen
        name="snackbars"
        options={{ title: 'Lanchonetes', tabBarIcon: ({ focused }) => <TabIcon emoji="🏪" focused={focused} /> }}
      />
      <Tabs.Screen
        name="products"
        options={{ title: 'Produtos', tabBarIcon: ({ focused }) => <TabIcon emoji="🍔" focused={focused} /> }}
      />
      <Tabs.Screen
        name="pos"
        options={{ title: 'PDV', tabBarIcon: ({ focused }) => <TabIcon emoji="🧾" focused={focused} /> }}
      />
      <Tabs.Screen
        name="reports"
        options={{ title: 'Relatórios', tabBarIcon: ({ focused }) => <TabIcon emoji="📊" focused={focused} /> }}
      />
    </Tabs>
  );
}
