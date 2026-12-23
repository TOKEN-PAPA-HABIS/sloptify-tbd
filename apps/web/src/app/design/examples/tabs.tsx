import { Tabs, TabsContent, TabsList, TabsTrigger } from "@visora/ui/components/tabs";

export default function TabsExample() {
  return (
    <Tabs defaultValue="design">
      <TabsList>
        <TabsTrigger value="design">Design</TabsTrigger>
        <TabsTrigger value="layers">Layers</TabsTrigger>
        <TabsTrigger value="export">Export</TabsTrigger>
      </TabsList>
      <TabsContent value="design">Design panel</TabsContent>
      <TabsContent value="layers">Layers panel</TabsContent>
      <TabsContent value="export">Export panel</TabsContent>
    </Tabs>
  );
}
